"""Turn a Wazuh alert into an IRIS case enriched from MISP.

Shuffle is the orchestrator. Its webhook receives the Wazuh alert and posts
that JSON here, or a Shuffle HTTP node performs the same two calls.
Nothing in this playbook isolates a host or changes an account.
"""

import re
import threading
import time

from dfir_soc.detect import EICAR_SHA256

RECOMMENDATIONS = {
    "100101": "Contact the user out of band. Revoke the newer session if they do not recognize the login.",
    "100202": "Reset the account password and review the successful session.",
    "100301": "Treat the successful source as untrusted until the user confirms it.",
    "100401": "Review the VPN profile and the new source address with the user.",
    "100501": "Confirm whether travel was expected. The success is outside the user's home countries.",
    "100601": "The hash is the EICAR antivirus test file. Record the host and remove the file if this was not an approved test.",
    "100701": "The hash is the EICAR antivirus test file. Record the path and remove the dropped copy if this was not an approved test.",
    "100801": "The hash is the EICAR antivirus test file staged for persistence. Record the path and remove it if this was not an approved test.",
    # AIT-ADS use cases
    "100901": "Block the scanning source at the firewall if it is not an approved scanner, and watch it for follow-up web attacks.",
    "100902": "Block the source at the web server or WAF, check which scanned paths returned 200, and patch the WordPress plugins it probed.",
    "100903": "Confirm with the owner that this account is meant to use sudo; if not, lock it and review the commands in auth.log.",
    "100904": "Treat the web server as compromised: isolate it, reset the switched-to account, and collect the shell history and web logs.",
    "100905": "Take the web server offline or block the source, preserve and remove the PHP file from wp-content/uploads, then hunt for the upload request.",
    "100906": "Find who stopped the unit (auditd and journal), restore the service, and check the host for other attacker activity.",
    "100907": "Block the destination domain at the DNS resolver, isolate the querying host, and identify which files the query names leak.",
}

_recent = {}
_recent_lock = threading.Lock()


def _seen_recently(key, window, now=None):
    """True when the same case key opened a case less than `window` seconds ago."""
    if window <= 0:
        return False
    now = time.time() if now is None else now
    with _recent_lock:
        last = _recent.get(key)
        if last is not None and now - last < window:
            return True
        _recent[key] = now
        return False


def handle_alert(alert, iris, misp, dedupe_seconds=0):
    # Wazuh's built-in Shuffle integration wraps the alert: {"title": ..., "rule_id": ..., "all_fields": {alert}}.
    if isinstance(alert.get("all_fields"), dict):
        alert = alert["all_fields"]
    rule = alert.get("rule") or {}
    rule_id = str(rule.get("id", ""))
    data = alert.get("data") or {}
    user = data.get("srcuser") or data.get("dstuser") or "unknown"
    indicators = _indicators(data)
    enrichment = []
    if misp is not None:
        for value in indicators["lookup"]:
            enrichment.append(misp.lookup(value))
    title = rule.get("description") or RECOMMENDATIONS.get(rule_id, "DFIR lab alert")
    recommendation = RECOMMENDATIONS.get(rule_id, "Review the alert and record the decision in the case.")
    mitre = _mitre(rule)
    evidence = _evidence(alert)
    description = _description(title, user, indicators, enrichment, recommendation, mitre, evidence)
    unit = re.search(r"unit=(\S+)", alert.get("full_log") or "")
    subject = user if user != "unknown" else (indicators["srcip"] or (unit and unit.group(1)) or alert.get("location") or "unknown")
    soc_id = f"DFIR-{rule_id}-{subject}"
    plan = {
        "rule_id": rule_id,
        "title": title,
        "soc_id": soc_id,
        "user": user,
        "recommendation": recommendation,
        "mitre": mitre,
        "enrichment": enrichment,
        "description": description,
    }
    if iris is None:
        plan["delivered"] = False
        return plan
    if _seen_recently(soc_id, dedupe_seconds):
        plan["delivered"] = False
        plan["deduplicated"] = True
        return plan
    case = iris.create_case(title[:120], description, soc_id)
    iris_alert = iris.create_alert(title[:120], description, soc_id, {"wazuh": alert, "enrichment": enrichment})
    plan["delivered"] = True
    plan["iris_case"] = case
    plan["iris_alert"] = iris_alert
    return plan


def _field(data, name):
    """Read a lab field whether Wazuh sent it flat ("dfir.sha256") or nested ({"dfir": {"sha256": ...}})."""
    nested = data.get("dfir") if isinstance(data.get("dfir"), dict) else {}
    return data.get(f"dfir.{name}") or nested.get(name) or data.get(name) or ""


def _mitre(rule):
    mitre = rule.get("mitre") or {}
    ids = mitre.get("id") or []
    names = mitre.get("technique") or []
    if isinstance(ids, str):
        ids = [ids]
    if isinstance(names, str):
        names = [names]
    return [f"{i} {n}".strip() for i, n in zip(ids, names + [""] * len(ids))]


def _evidence(alert):
    data = alert.get("data") or {}
    audit = data.get("audit") if isinstance(data.get("audit"), dict) else {}
    dns = data.get("dns") if isinstance(data.get("dns"), dict) else {}
    out = []
    for label, value in (
        ("Host", (alert.get("agent") or {}).get("name") or (alert.get("predecoder") or {}).get("hostname")),
        ("Log", alert.get("location")),
        ("URL", data.get("url")),
        ("HTTP status", data.get("id")),
        ("Audit", " ".join(f"{k}={audit[k]}" for k in ("type", "id") if audit.get(k))),
        ("DNS", f"{dns.get('queries')} queries, entropy {dns.get('entropy')}, e.g. {dns.get('sample')}" if dns else ""),
        ("Raw log", (alert.get("full_log") or "")[:500]),
    ):
        if value:
            out.append(f"{label}: {value}")
    return out


def _indicators(data):
    values = []
    srcip = data.get("srcip") or ""
    if srcip in {"?", "-", "(none)"}:
        srcip = ""
    sha256 = _field(data, "sha256")
    if srcip:
        values.append(srcip)
    if sha256 and sha256 not in {"-", EICAR_SHA256}:
        values.append(sha256)
    if sha256 == EICAR_SHA256:
        values.append(sha256)
    dns = data.get("dns") if isinstance(data.get("dns"), dict) else {}
    domain = ".".join((dns.get("sample") or "").rstrip(".").split(".")[-2:])
    if domain:
        values.append(domain)
    return {
        "srcip": srcip,
        "country": _field(data, "country"),
        "sha256": sha256,
        "path": _field(data, "path"),
        "lookup": values,
    }


def _description(title, user, indicators, enrichment, recommendation, mitre=(), evidence=()):
    lines = [
        title,
        "MITRE ATT&CK: " + (", ".join(mitre) or "-"),
        f"User: {user}",
        f"Source IP: {indicators['srcip'] or '-'}",
        f"Country: {indicators['country'] or '-'}",
        f"SHA-256: {indicators['sha256'] or '-'}",
        f"Path: {indicators['path'] or '-'}",
        *evidence,
        "MISP:",
    ]
    if not enrichment:
        lines.append("- enrichment was not requested")
    for item in enrichment:
        if item.get("status") == "hit":
            comments = "; ".join(attr.get("comment") or attr.get("category") or "match" for attr in item["attributes"])
            lines.append(f"- {item['value']}: {comments}")
        elif item.get("status") == "unavailable":
            lines.append(f"- {item['value']}: MISP unavailable")
        else:
            lines.append(f"- {item['value']}: no matching attribute")
    lines.append(f"Recommended action: {recommendation}")
    return "\n".join(lines)
