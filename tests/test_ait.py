"""AIT use cases UC1-UC7.

Unit tests use log lines copied from the AIT-LDSv2 harrison scenario and always run.
The scenario tests score the full AIT-ADS and need the data set: set AIT_DATA to the folder
that holds labels.csv, alerts_raw/ and raw/ (see ait/README.md); otherwise they are skipped.
"""

import os
import re
from datetime import datetime, timezone
from pathlib import Path

import pytest

from dfir_soc import ait

ROOT = Path(__file__).parents[1]
AIT_DATA = os.environ.get("AIT_DATA")

WEBSHELL = ('10.237.1.238 - - [08/Feb/2022:07:56:05 +0000] "GET /wp-content/uploads/2022/02/'
            'yumzrshbwn-1644306962.5811.php?wp_meta=WyJscyIsICItbCIsICIvdmFyL3d3dyJd HTTP/1.1" 200 506904 "-" '
            '"python-requests/2.27.1"')
DIRB_404 = ('10.237.1.238 - - [08/Feb/2022:07:34:14 +0000] "GET /wp-content/uploads/admin.php HTTP/1.1" '
            '404 363 "-" "Mozilla/4.0 (compatible; MSIE 6.0; Windows NT 5.1)"')
NMAP = ('10.237.1.238 - - [08/Feb/2022:07:16:34 +0000] "GET /HNAP1 HTTP/1.1" 404 360 "-" '
        '"Mozilla/5.0 (compatible; Nmap Scripting Engine; https://nmap.org/book/nse.html)"')
STOP_AUTEM = ("type=SERVICE_STOP msg=audit(1644311700.834:968): pid=1 uid=0 auid=4294967295 ses=4294967295 "
              "msg='unit=autem comm=\"systemd\" exe=\"/lib/systemd/systemd\" hostname=? addr=? terminal=? res=success'")
STOP_APT = STOP_AUTEM.replace("unit=autem", "unit=apt-daily")
EXFIL = ("Feb  4 00:00:07 dnsmasq[14664]: query[A] 3x6-.323-.c0MajfoD6d1cXxLVvXokd3VnZteXD7D6P7DgXHKfPmsFV9LdO0slAMhEgnaGLH-"
         ".9lbzkEjG1mRepfAtT/qbRpfPzU*S4aknu*mSeBGyeiN*8*yWa7SGAVFgS8nP5E-.customers_2013.xlsx.db-21.greer.biz from 192.168.131.109")
NORMAL_DNS = "Feb  8 09:14:08 dnsmasq[14453]: query[MX] taylor.harrison.com from 172.28.192.4"


def ts(text):
    return datetime.fromisoformat(text).replace(tzinfo=timezone.utc).timestamp()


def test_webshell_request_is_detected_and_404_probe_is_not():
    hits = ait.detect_webshell([WEBSHELL, DIRB_404])
    assert [d.rule_id for d in hits] == ["100905"]
    assert hits[0].source == "10.237.1.238"
    assert hits[0].time == ts("2022-02-08T07:56:05")


def test_wordpress_thumbnail_of_uploaded_php_is_not_a_webshell_hit():
    thumb = WEBSHELL.replace("5811.php?wp_meta=WyJscyIsICItbCIsICIvdmFyL3d3dyJd", "5811-225x300.php")
    assert ait.detect_webshell([thumb]) == []


def test_nmap_user_agent_in_web_log_is_a_service_scan():
    assert [d.rule_id for d in ait.detect_nmap_web([NMAP, DIRB_404])] == ["100901"]


def test_unknown_unit_stop_alerts_and_known_maintenance_unit_does_not():
    events = ait.service_units([STOP_AUTEM, STOP_APT])
    assert events == [(1644311700.834, "autem"), (1644311700.834, "apt-daily")]
    hits = ait.detect_service_stop(events, known_units={"apt-daily"})
    assert [d.source for d in hits] == ["autem"]


def test_exfil_query_has_long_high_entropy_label_and_normal_query_does_not():
    qname = ait.DNS_QUERY.search(EXFIL).group(2)
    length, entropy = ait.query_score(qname)
    assert length >= 30 and entropy >= 4.0
    assert ait.is_suspicious_query(qname)
    assert not ait.is_suspicious_query("taylor.harrison.com")
    assert not ait.is_suspicious_query("database.clamav.net.cdn.cloudflare.net")


def test_dns_exfil_needs_five_queries_in_ten_minutes_from_one_source():
    four = [EXFIL] * 4 + [NORMAL_DNS] * 20
    assert ait.detect_dns_exfil(four) == []
    five = [EXFIL] * 5
    hits = ait.detect_dns_exfil(five)
    assert [(d.rule_id, d.source) for d in hits] == [("100907", "192.168.131.109")]


def _ads(t, rid, **data):
    program = data.pop("program", "sudo")
    return ts(t), {"rule": {"id": rid, "description": ""}, "data": data,
                   "predecoder": {"hostname": "intranet-server", "program_name": program}}


def test_su_from_service_account_then_sudo_is_100904():
    alerts = [
        _ads("2022-02-08T08:36:38", "5501", uid="33", dstuser="jward", program="su"),
        _ads("2022-02-08T08:36:54", "5403", srcuser="jward", dstuser="root"),
    ]
    ids = [d.rule_id for d in ait.detect_from_ads(alerts)]
    assert "100904" in ids and "100903" in ids


def test_sudo_long_after_su_is_only_first_sudo():
    alerts = [
        _ads("2022-02-08T08:00:00", "5501", uid="33", dstuser="jward", program="su"),
        _ads("2022-02-08T08:36:54", "5403", srcuser="jward", dstuser="root"),
    ]
    assert [d.rule_id for d in ait.detect_from_ads(alerts)] == ["100903"]


def test_root_su_does_not_count_as_service_account():
    alerts = [
        _ads("2022-02-08T08:36:38", "5501", uid="0", dstuser="jward", program="su"),
        _ads("2022-02-08T08:36:54", "5403", srcuser="jward", dstuser="root"),
    ]
    assert "100904" not in [d.rule_id for d in ait.detect_from_ads(alerts)]


def test_score_counts_detection_delay_and_false_positive():
    windows = [("webshell", 100.0, 200.0), ("dirb", 50.0, 99.0)]
    dets = [ait.Detection(130.0, "100905", "a"), ait.Detection(1000.0, "100905", "a"),
            ait.Detection(60.0, "100905", "b")]
    s = ait.score("x", dets, windows)
    assert s.phases["webshell"].detected and s.phases["webshell"].first_delay == 30.0
    assert s.false_positives["100905"] == 1
    assert s.in_other_phase["100905"] == 1
    assert not s.phases["dirb"].detected


def test_dedupe_keeps_one_alert_per_rule_and_source_per_window():
    dets = [ait.Detection(t, "100902", "10.0.0.1") for t in (0, 100, 599, 601)]
    assert [d.time for d in ait.dedupe(dets)] == [0, 601]


def test_rule_pack_has_every_rule_with_its_mitre_technique():
    text = (ROOT / "wazuh" / "rules" / "ait-rules.xml").read_text(encoding="utf-8")
    for rid, (_uc, _phases, mitre, _title) in ait.RULES.items():
        block = re.search(rf'<rule id="{rid}".*?</rule>', text, re.S)
        assert block, rid
        for technique in mitre.split(", "):
            assert f"<id>{technique}</id>" in block.group(0), (rid, technique)


def test_integration_forwards_the_ait_rules():
    text = (ROOT / "wazuh" / "integration" / "shuffle.xml").read_text(encoding="utf-8")
    for rid in ait.RULES:
        assert rid in text


# ---------------------------------------------------------------- full data set

needs_data = pytest.mark.skipif(not AIT_DATA, reason="set AIT_DATA to the AIT-ADS folder to score the scenarios")


@pytest.fixture(scope="module")
def scored():
    root = Path(AIT_DATA)
    phases = ait.load_phases(root / "labels.csv")
    known = ait.baseline_units(root, sorted(phases), phases)
    return {sc: ait.score(sc, ait.scenario_detections(root, sc, known), phases[sc]) for sc in sorted(phases)}


@needs_data
@pytest.mark.parametrize("phase", ["service_scans", "wpscan", "dirb", "webshell", "privilege_escalation", "service_stop"])
def test_phase_detected_in_all_eight_scenarios(scored, phase):
    missed = [sc for sc, s in scored.items() if not s.phases[phase].detected]
    assert len(scored) == 8
    assert missed == []


@needs_data
def test_host_rules_detect_within_twenty_seconds(scored):
    for sc, s in scored.items():
        for phase in ("service_scans", "webshell", "privilege_escalation", "service_stop", "dirb"):
            assert s.phases[phase].first_delay <= 20, (sc, phase, s.phases[phase].first_delay)


@needs_data
def test_false_positives_from_host_rules_stay_small(scored):
    # 100907 is excluded: its "false positives" are the exfiltration itself, outside AIT's window.
    for sc, s in scored.items():
        host_fp = sum(n for rid, n in s.false_positives.items() if rid != "100907")
        assert host_fp <= 15, (sc, dict(s.false_positives))


@needs_data
def test_dns_exfil_precision_and_recall_against_line_labels():
    root = Path(AIT_DATA)
    for sc in ("fox", "harrison", "russellmitchell", "santos", "wardbeck", "wheeler", "wilson"):
        r = ait.dns_line_eval(root, sc)
        assert r is not None, sc
        assert r["precision"] >= 0.98 and r["recall"] >= 0.97, (sc, r)
