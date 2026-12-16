import json
from datetime import timedelta
from pathlib import Path

from dfir_soc.detect import EICAR_SHA256, evaluate
from dfir_soc.playbook import handle_alert
from dfir_soc.scenarios import HOME_COUNTRIES, SCENARIOS, T0, login, syslog_line


def ids_for(events):
    return {item.rule_id for item in evaluate(events, HOME_COUNTRIES)}


def test_each_story_raises_its_rule():
    assert len(SCENARIOS) == 8
    for scenario in SCENARIOS:
        assert ids_for(scenario.events) == scenario.rule_ids, scenario.name


def test_nearby_countries_are_not_impossible_travel():
    events = [
        login(0, "alice", "success", "203.0.113.10", "DE"),
        login(120, "alice", "success", "203.0.113.20", "FR"),
    ]
    assert "100101" not in ids_for(events)


def test_unrelated_file_hash_is_ignored():
    event = login(0, "bob", "success", "203.0.113.40", "US")
    event = event.__class__(
        T0, "file", "execute", "bob", "10.0.0.20", "DE", "sysmon",
        sha256="a" * 64, path="temp/notes.txt",
    )
    assert ids_for([event]) == set()


def test_syslog_line_keeps_fields_wazuh_can_decode():
    line = syslog_line(SCENARIOS[0].events[0])
    assert "dfir-lab: action=login result=success user=alice" in line
    assert "sha256=-" in line


def test_playbook_plans_an_iris_case_and_records_the_misp_hit():
    scenario = next(item for item in SCENARIOS if item.name == "eicar-executed")
    detection = evaluate(scenario.events, HOME_COUNTRIES)[0]
    alert = {
        "rule": {"id": detection.rule_id, "level": detection.level, "description": detection.title},
        "data": {
            "srcuser": detection.user,
            "srcip": detection.indicators["srcip"],
            "dfir.sha256": EICAR_SHA256,
            "dfir.path": detection.indicators["path"],
        },
    }

    class Misp:
        def lookup(self, value):
            if value == EICAR_SHA256:
                return {"status": "hit", "value": value, "attributes": [{"comment": "EICAR antivirus test file", "category": "Payload delivery"}]}
            return {"status": "miss", "value": value, "attributes": []}

    plan = handle_alert(alert, iris=None, misp=Misp())
    assert plan["delivered"] is False
    assert plan["rule_id"] == "100601"
    assert "EICAR antivirus test file" in plan["description"]
    assert "Recommended action:" in plan["description"]
    assert plan["soc_id"] == "DFIR-100601-bob"


def test_playbook_reads_nested_wazuh_fields():
    # Wazuh's alerts.json nests dynamic decoder fields: data.dfir.sha256, not data["dfir.sha256"].
    alert = {
        "rule": {"id": "100601", "level": 12, "description": "Suspicious file executed: EICAR test file"},
        "data": {"srcuser": "bob", "srcip": "10.0.0.20",
                 "dfir": {"country": "DE", "sha256": EICAR_SHA256, "path": "temp/sample.com"}},
    }
    plan = handle_alert(alert, iris=None, misp=None)
    assert f"SHA-256: {EICAR_SHA256}" in plan["description"]
    assert "Country: DE" in plan["description"]
    assert "Path: temp/sample.com" in plan["description"]


def test_playbook_unwraps_the_wazuh_shuffle_envelope():
    inner = {
        "rule": {"id": "100801", "level": 13, "description": "EICAR test file staged in a persistence location"},
        "data": {"srcuser": "bob", "dfir": {"sha256": EICAR_SHA256, "path": "startup/update.com"}},
    }
    envelope = {"severity": 3, "pretext": "WAZUH Alert", "title": inner["rule"]["description"],
                "rule_id": "100801", "all_fields": inner}
    plan = handle_alert(envelope, iris=None, misp=None)
    assert plan["rule_id"] == "100801"
    assert plan["soc_id"] == "DFIR-100801-bob"
    assert "Path: startup/update.com" in plan["description"]


def test_success_outside_the_failure_window_does_not_correlate():
    events = [
        login(0, "bob", "failure", "203.0.113.40", "US"),
        login(1, "bob", "failure", "203.0.113.40", "US"),
        login(2, "bob", "failure", "203.0.113.40", "US"),
        login(3, "bob", "failure", "203.0.113.40", "US"),
        login(4, "bob", "failure", "203.0.113.40", "US"),
        login(5, "bob", "failure", "203.0.113.40", "US"),
    ]
    late = events[-1].__class__(
        T0 + timedelta(minutes=30), "login", "success", "bob", "203.0.113.40", "US", "ssh",
    )
    assert "100202" not in ids_for(events + [late])


def test_wazuh_rules_use_the_same_ids():
    rules = Path(__file__).parents[1] / "wazuh" / "rules" / "dfir-lab-rules.xml"
    text = rules.read_text(encoding="utf-8")
    for scenario in SCENARIOS:
        for rule_id in scenario.rule_ids:
            assert f'id="{rule_id}"' in text


AIT_WEBSHELL_ALERT = {
    "title": "AIT UC5",
    "rule_id": "100905",
    "all_fields": {
        "rule": {"id": "100905", "description": "AIT UC5: PHP file executed from the WordPress uploads directory (web shell)",
                 "mitre": {"id": ["T1190", "T1505.003"], "technique": ["Exploit Public-Facing Application", "Web Shell"]}},
        "agent": {"name": "wazuh.manager"},
        "location": "/var/log/ait/intranet-access.log",
        "data": {"srcip": "10.237.1.238", "url": "/wp-content/uploads/2022/02/yumzrshbwn-1644306962.5811.php?wp_meta=x", "id": "200"},
        "full_log": "10.237.1.238 - - [08/Feb/2022:07:56:05 +0000] \"GET /wp-content/uploads/... HTTP/1.1\" 200 ...",
    },
}


class _RecordingIris:
    def __init__(self):
        self.cases = []

    def create_case(self, title, description, soc_id):
        self.cases.append((title, description, soc_id))
        return {"case_id": len(self.cases)}

    def create_alert(self, title, description, soc_id, source):
        return {"alert_id": len(self.cases)}


class _Misp:
    def lookup(self, value):
        return {"value": value, "status": "hit", "attributes": [{"comment": "AIT harrison attacker"}]}


def test_ait_webshell_case_has_mitre_evidence_misp_and_action():
    iris = _RecordingIris()
    plan = handle_alert(AIT_WEBSHELL_ALERT, iris, _Misp())
    title, description, soc_id = iris.cases[0]
    assert soc_id == "DFIR-100905-10.237.1.238"
    assert "T1505.003 Web Shell" in description
    assert "URL: /wp-content/uploads/2022/02/yumzrshbwn" in description
    assert "10.237.1.238: AIT harrison attacker" in description
    assert "wp-content/uploads" in plan["recommendation"]


def test_repeated_alert_opens_one_case_within_the_dedupe_window():
    iris = _RecordingIris()
    alert = json.loads(json.dumps(AIT_WEBSHELL_ALERT))
    alert["all_fields"]["data"]["srcip"] = "10.99.99.99"
    first = handle_alert(alert, iris, None, dedupe_seconds=3600)
    second = handle_alert(alert, iris, None, dedupe_seconds=3600)
    assert first["delivered"] and not second["delivered"] and second["deduplicated"]
    assert len(iris.cases) == 1


def test_dns_exfil_case_looks_up_the_exfil_domain_and_service_stop_names_the_unit():
    iris = _RecordingIris()
    dns_alert = {"rule": {"id": "100907", "description": "AIT UC7"},
                 "data": {"srcip": "192.168.131.109", "dns": {"queries": "5", "entropy": "5.3",
                                                              "sample": "3x6-.59-.abc-.x.docx.db-21.greer.biz"}}}
    plan = handle_alert(dns_alert, iris, _Misp())
    assert [e["value"] for e in plan["enrichment"]] == ["192.168.131.109", "greer.biz"]
    stop = {"rule": {"id": "100906", "description": "AIT UC6"}, "data": {"srcip": "?"},
            "full_log": "type=SERVICE_STOP msg=audit(1644311700.834:968): msg='unit=autem comm=\"systemd\" addr=?'"}
    plan = handle_alert(stop, iris, _Misp())
    assert plan["soc_id"] == "DFIR-100906-autem"
    assert plan["enrichment"] == []
