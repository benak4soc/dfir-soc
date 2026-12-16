"""AIT Alert Data Set (AIT-ADS) use cases UC1-UC7: detection logic and phase scoring.

Each detector mirrors one rule of wazuh/rules/ait-rules.xml so the eight AIT scenarios
can be scored offline, without replaying days of logs through a Wazuh manager.

Inputs (see ait/README.md for how they are fetched):
  <root>/labels.csv                      phase windows per scenario (from AIT-ADS on Zenodo)
  <root>/alerts_raw/<scenario>_wazuh.json  stock Wazuh + Suricata alerts (AIT-ADS)
  <root>/raw/<scenario>/gather/...       selected AIT-LDSv2 raw logs (Apache, auth, audit, dnsmasq)
"""

import csv
import json
import math
import re
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

PHASES = [
    "network_scans", "service_scans", "wpscan", "dirb", "webshell",
    "cracking", "reverse_shell", "privilege_escalation", "service_stop", "dnsteal",
]

# rule id -> (use case, phases it is meant to catch, MITRE technique, title)
RULES = {
    "100901": ("UC1", {"service_scans"}, "T1046", "Network service scan against a server"),
    "100902": ("UC2/UC3", {"wpscan", "dirb"}, "T1595.002, T1595.003", "Web vulnerability scan or directory brute force"),
    "100903": ("UC4", {"privilege_escalation"}, "T1548.003", "First sudo by a user"),
    "100904": ("UC4", {"privilege_escalation"}, "T1078.003, T1548.003", "Service account switched user, then sudo to root"),
    "100905": ("UC5", {"webshell"}, "T1190, T1505.003", "PHP executed from the WordPress uploads directory"),
    "100906": ("UC6", {"service_stop"}, "T1489", "Unknown systemd service stopped"),
    "100907": ("UC7", {"dnsteal"}, "T1048.003", "High-entropy DNS queries (possible DNS exfiltration)"),
}

NOT_DETECTABLE = {
    "network_scans": "ICMP/ARP host discovery reaches no host log the lab reads; only Suricata sees it.",
    "cracking": "Password cracking runs offline on the attacker machine; no log on the victims.",
    "reverse_shell": "Outbound shell from the web server leaves no auth, audit or web log line.",
}

DEDUP_SECONDS = 600
SCENARIO_YEAR = 2022


@dataclass
class Detection:
    time: float
    rule_id: str
    source: str
    detail: str = ""


@dataclass
class PhaseResult:
    phase: str
    expected_rules: list
    detected: bool = False
    first_delay: float = None
    hits: int = 0


@dataclass
class ScenarioScore:
    scenario: str
    phases: dict = field(default_factory=dict)
    false_positives: Counter = field(default_factory=Counter)
    in_other_phase: Counter = field(default_factory=Counter)
    detections: int = 0


# ---------------------------------------------------------------- inputs

def load_phases(labels_csv):
    out = defaultdict(list)
    with open(labels_csv, newline="") as fh:
        for row in csv.DictReader(fh):
            out[row["scenario"]].append((row["attack"], float(row["start"]), float(row["end"])))
    return dict(out)


def phase_of(t, windows):
    for name, start, end in windows:
        if start <= t <= end:
            return name
    return None


def iter_ads(path):
    """Yield (epoch, alert) from an AIT-ADS <scenario>_wazuh.json file."""
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            alert = json.loads(line)
            t = datetime.fromisoformat(alert["@timestamp"].replace("Z", "+00:00")).timestamp()
            yield t, alert


SYSLOG_TS = re.compile(r"^(\w{3}) +(\d+) (\d\d):(\d\d):(\d\d) ")
APACHE_TS = re.compile(r"\[(\d\d)/(\w{3})/(\d{4}):(\d\d):(\d\d):(\d\d) ([+-]\d{4})\]")
AUDIT_TS = re.compile(r"msg=audit\((\d+\.\d+):")
MONTHS = {m: i for i, m in enumerate(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], 1)}


def syslog_time(line, year=SCENARIO_YEAR):
    m = SYSLOG_TS.match(line)
    if not m:
        return None
    mon, day, hh, mm, ss = m.groups()
    return datetime(year, MONTHS[mon], int(day), int(hh), int(mm), int(ss), tzinfo=timezone.utc).timestamp()


def apache_time(line):
    m = APACHE_TS.search(line)
    if not m:
        return None
    dd, mon, yyyy, hh, mm, ss, _tz = m.groups()
    return datetime(int(yyyy), MONTHS[mon], int(dd), int(hh), int(mm), int(ss), tzinfo=timezone.utc).timestamp()


def read_lines(paths):
    for path in paths:
        with open(path, encoding="utf-8", errors="replace") as fh:
            yield from fh


def raw_files(root, scenario, pattern):
    base = Path(root) / "raw" / scenario / "gather"
    return sorted(base.glob(pattern))


# ---------------------------------------------------------------- detectors on AIT-ADS alerts

SERVICE_ACCOUNT_UID = re.compile(r"^[1-9]\d{0,2}$")  # uid 1-999: daemon/service accounts such as www-data (33)


def detect_from_ads(alerts):
    """UC1-UC4 from stock Wazuh/Suricata alerts. Mirrors rules 100901-100904."""
    out = []
    last_su_by_service = {}  # host -> time of su session opened by a service account
    seen_sudo_users = set()
    for t, a in alerts:
        rule = a.get("rule", {})
        rid = str(rule.get("id", ""))
        data = a.get("data", {}) or {}
        host = (a.get("predecoder") or {}).get("hostname") or a.get("agent", {}).get("name", "")
        full_log = a.get("full_log", "") or ""
        sig = ((data.get("alert") or {}).get("signature") or "") if isinstance(data.get("alert"), dict) else ""

        # 100901: sshd banner grab (5706), Suricata ET SCAN, or Nmap NSE user agent in a web log
        if rid == "5706" or sig.startswith("ET SCAN") or "Nmap Scripting Engine" in full_log:
            out.append(Detection(t, "100901", host, rule.get("description", "")))
        # 100902: stock 31151 = many 4xx from one source
        if rid == "31151":
            out.append(Detection(t, "100902", data.get("srcip", host), "multiple 4xx from one source"))
        # 100904 helper: PAM su session opened by a service account
        if rid == "5501" and "su" in ((a.get("predecoder") or {}).get("program_name", "")) \
                and SERVICE_ACCOUNT_UID.match(str(data.get("uid", ""))):
            last_su_by_service[host] = t
        if rid in ("5402", "5403"):
            user = data.get("srcuser", "")
            if rid == "5403" or user not in seen_sudo_users:
                out.append(Detection(t, "100903", host, f"first sudo by {user}"))
            seen_sudo_users.add(user)
            su_t = last_su_by_service.get(host)
            if su_t is not None and 0 <= t - su_t <= 600:
                out.append(Detection(t, "100904", host, f"{user} sudo to root after su from service account"))
    return out


# ---------------------------------------------------------------- detectors on raw logs

ACCESS = re.compile(r'^(\S+) \S+ \S+ \[[^\]]+\] "(?:GET|POST|HEAD|PUT) (\S+) [^"]*" (\d{3}) ')
# The -WxH.php copies are thumbnails WordPress made of the uploaded file; users browsing the media
# library load them, so they are excluded (they stay visible through stock rules).
UPLOAD_PHP = re.compile(r"^/wp-content/uploads/(?!.*-\d+x\d+\.php)(.*)\.(php\d?|phtml|phar)(\?|$)", re.I)


def detect_webshell(lines):
    """UC5 / rule 100905: a PHP file under wp-content/uploads answered 2xx."""
    out = []
    for line in lines:
        m = ACCESS.match(line)
        if not m:
            continue
        src, url, status = m.groups()
        if status.startswith("2") and UPLOAD_PHP.match(url):
            t = apache_time(line)
            if t is not None:
                out.append(Detection(t, "100905", src, url[:120]))
    return out


def detect_nmap_web(lines):
    """UC1 / rule 100901 on raw Apache logs: Nmap Scripting Engine user agent."""
    out = []
    for line in lines:
        if "Nmap Scripting Engine" in line:
            t = apache_time(line)
            m = ACCESS.match(line)
            if t is not None:
                out.append(Detection(t, "100901", m.group(1) if m else "", "Nmap NSE user agent"))
    return out


SERVICE_STOP = re.compile(r"type=SERVICE_STOP msg=audit\((\d+\.\d+):\d+\).*unit=(\S+)")


def service_units(lines):
    out = []
    for line in lines:
        m = SERVICE_STOP.search(line)
        if m:
            out.append((float(m.group(1)), m.group(2)))
    return out


def detect_service_stop(events, known_units):
    """UC6 / rule 100906: SERVICE_STOP for a unit outside the baseline list."""
    return [Detection(t, "100906", unit, f"unit={unit}") for t, unit in events if unit not in known_units]


DNS_QUERY = re.compile(r"query\[(\w+)\] (\S+) from (\S+)")


def shannon(text):
    if not text:
        return 0.0
    counts = Counter(text)
    n = len(text)
    return -sum(c / n * math.log2(c / n) for c in counts.values())


def query_score(qname):
    """Longest label and its entropy. Exfil tools pack base32/64 data into long labels."""
    labels = [lab for lab in qname.rstrip(".").split(".") if lab]
    longest = max(labels, key=len) if labels else ""
    return len(longest), shannon(longest)


def is_suspicious_query(qname, min_len=30, min_entropy=4.0):
    length, entropy = query_score(qname)
    return length >= min_len and entropy >= min_entropy


def detect_dns_exfil(lines, min_len=30, min_entropy=4.0, per_window=5, window=600):
    """UC7 / rule 100907: >= per_window suspicious queries from one source inside window seconds.

    Emits one detection per source per window, so a two-hour exfiltration gives about 12 alerts.
    """
    out = []
    buckets = defaultdict(list)
    for line in lines:
        m = DNS_QUERY.search(line)
        if not m or not is_suspicious_query(m.group(2), min_len, min_entropy):
            continue
        t = syslog_time(line)
        if t is None:
            continue
        buckets[(m.group(3), int(t // window))].append((t, m.group(2)))
    for (src, _slot), hits in sorted(buckets.items(), key=lambda kv: kv[1][0][0]):
        if len(hits) >= per_window:
            out.append(Detection(hits[0][0], "100907", src, f"{len(hits)} high-entropy queries, e.g. {hits[0][1][:60]}"))
    return out


# ---------------------------------------------------------------- scenario pipeline and scoring

def dedupe(detections, seconds=DEDUP_SECONDS):
    """Keep the first detection per (rule, source) every `seconds`, like Wazuh's ignore= attribute."""
    out, last = [], {}
    for d in sorted(detections, key=lambda d: d.time):
        key = (d.rule_id, d.source)
        if key in last and d.time - last[key] < seconds:
            continue
        last[key] = d.time
        out.append(d)
    return out


def baseline_units(root, scenarios, phases):
    """Units seen stopping before each scenario's first attack phase: the 'normal maintenance' list."""
    units = set()
    for sc in scenarios:
        first = min(start for _n, start, _e in phases[sc])
        for t, unit in service_units(read_lines(raw_files(root, sc, "*/logs/audit/audit.log*"))):
            if t < first:
                units.add(unit)
    return units


def scenario_detections(root, scenario, known_units=None):
    root = Path(root)
    found = []
    ads = root / "alerts_raw" / f"{scenario}_wazuh.json"
    if ads.exists():
        found += detect_from_ads(iter_ads(ads))
    access = raw_files(root, scenario, "intranet_server/logs/apache2/*-access.log*")
    if access:
        found += detect_webshell(read_lines(access))
    audits = raw_files(root, scenario, "*/logs/audit/audit.log*")
    if audits and known_units is not None:
        found += detect_service_stop(service_units(read_lines(audits)), known_units)
    dns = raw_files(root, scenario, "inet-firewall/logs/dnsmasq.log*")
    if dns:
        found += detect_dns_exfil(read_lines(dns))
    return sorted(found, key=lambda d: d.time)


def score(scenario, detections, windows):
    """Phase detection and delay use every detection; false positives are counted after dedupe,
    the way an analyst would see them with Wazuh's ignore= de-duplication."""
    result = ScenarioScore(scenario)
    starts = {name: start for name, start, _end in windows}
    for phase in PHASES:
        expected = [rid for rid, (_uc, phs, _m, _t) in RULES.items() if phase in phs]
        result.phases[phase] = PhaseResult(phase, expected)
    for d in detections:
        ph = phase_of(d.time, windows)
        if ph is None:
            continue
        pr = result.phases[ph]
        if d.rule_id in pr.expected_rules:
            pr.hits += 1
            delay = d.time - starts[ph]
            if not pr.detected or delay < pr.first_delay:
                pr.first_delay = delay
            pr.detected = True
    for d in dedupe(detections):
        result.detections += 1
        ph = phase_of(d.time, windows)
        if ph is None:
            result.false_positives[d.rule_id] += 1
        elif d.rule_id not in result.phases[ph].expected_rules:
            result.in_other_phase[d.rule_id] += 1
    return result


def dns_line_eval(root, scenario, min_len=30, min_entropy=4.0):
    """UC7 against AIT-LDSv2 per-line labels: precision and recall of single DNS queries.

    AIT's dnsteal time window does not line up with the dnsmasq log (the exfiltration
    queries run for days), so the per-line labels are the fairer ground truth here.
    """
    base = Path(root) / "raw" / scenario
    log = base / "gather" / "inet-firewall" / "logs" / "dnsmasq.log"
    lab = base / "labels" / "inet-firewall" / "logs" / "dnsmasq.log"
    if not (log.exists() and lab.exists()):
        return None
    truth = set()
    with open(lab, encoding="utf-8") as fh:
        for line in fh:
            item = json.loads(line)
            if "dnsteal" in item.get("labels", []):
                truth.add(item["line"])
    tp = fp = fn = 0
    with open(log, encoding="utf-8", errors="replace") as fh:
        for n, line in enumerate(fh, 1):
            m = DNS_QUERY.search(line)
            if not m:
                continue
            pred = is_suspicious_query(m.group(2), min_len, min_entropy)
            real = n in truth
            tp += pred and real
            fp += pred and not real
            fn += real and not pred
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    return {"tp": tp, "fp": fp, "fn": fn, "precision": precision, "recall": recall}


def markdown_table(scores):
    head = "| Phase | Rules | " + " | ".join(s.scenario for s in scores) + " | Detected |"
    sep = "|---|---|" + "---|" * len(scores) + "---|"
    rows = [head, sep]
    for phase in PHASES:
        cells = []
        hit = 0
        for s in scores:
            pr = s.phases[phase]
            if not pr.expected_rules:
                cells.append("n/a")
            elif phase == "dnsteal":
                cells.append("see UC7")
            elif pr.detected:
                hit += 1
                cells.append(f"yes ({pr.first_delay:.0f}s)")
            else:
                cells.append("no")
        rules = ", ".join(scores[0].phases[phase].expected_rules) or "none"
        total = f"{hit}/{len(scores)}" if scores[0].phases[phase].expected_rules else "gap"
        if phase == "dnsteal":
            total = "per-line labels"
        rows.append(f"| {phase} | {rules} | " + " | ".join(cells) + f" | {total} |")
    host = [sum(n for r, n in s.false_positives.items() if r != "100907") for s in scores]
    rows.append("| false positives, rules 100901-100906 | outside all windows | " + " | ".join(map(str, host)) + f" | {sum(host)} |")
    dns = [s.false_positives.get("100907", 0) for s in scores]
    rows.append("| 100907 alerts outside the dnsteal window | see UC7 | " + " | ".join(map(str, dns)) + f" | {sum(dns)} |")
    return "\n".join(rows)
