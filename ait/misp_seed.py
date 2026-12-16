"""Load the AIT scenario attacker addresses into MISP as one event (UC8).

    python ait/misp_seed.py <misp_url> <api_key>

The attacker of each scenario is the source of the in-phase web shell requests
(src/dfir_soc/ait.py, detect_webshell); the exfiltration domain is from the harrison dnsmasq log.
Running it twice does not duplicate the event: an event with the same info is reused.
"""

import json
import ssl
import sys
import urllib.request

INFO = "AIT-LDSv2 attacker infrastructure (8 scenarios)"
ATTACKERS = {
    "fox": "172.17.130.196",
    "harrison": "10.237.1.238",
    "russellmitchell": "172.19.131.174",
    "santos": "172.21.128.119",
    "shaw": "172.24.249.224",
    "wardbeck": "10.132.56.81",
    "wheeler": "10.38.243.125",
    "wilson": "10.182.193.78",
}
DOMAINS = {"harrison": "greer.biz"}


def call(base, key, method, path, body=None):
    req = urllib.request.Request(base.rstrip("/") + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": key, "Accept": "application/json",
                                          "Content-Type": "application/json"})
    with urllib.request.urlopen(req, context=ssl._create_unverified_context(), timeout=60) as resp:
        return json.loads(resp.read().decode())


def main():
    base, key = sys.argv[1], sys.argv[2]
    found = call(base, key, "POST", "/events/restSearch", {"eventinfo": INFO, "metadata": True})
    events = found.get("response", [])
    if events:
        event_id = events[0]["Event"]["id"]
    else:
        event = call(base, key, "POST", "/events/add", {
            "info": INFO, "distribution": 0, "threat_level_id": 2, "analysis": 2,
            "Tag": [{"name": "tlp:green"}],
        })
        event_id = event["Event"]["id"]
    existing = call(base, key, "POST", "/attributes/restSearch", {"eventid": event_id})
    have = {a["value"] for a in existing.get("response", {}).get("Attribute", [])}
    added = 0
    for scenario, ip in ATTACKERS.items():
        if ip not in have:
            call(base, key, "POST", f"/attributes/add/{event_id}", {
                "type": "ip-src", "category": "Network activity", "value": ip, "to_ids": True,
                "comment": f"AIT {scenario} attacker: scans, WordPress exploit, web shell"})
            added += 1
    for scenario, domain in DOMAINS.items():
        if domain not in have:
            call(base, key, "POST", f"/attributes/add/{event_id}", {
                "type": "domain", "category": "Network activity", "value": domain, "to_ids": True,
                "comment": f"AIT {scenario} DNS exfiltration domain"})
            added += 1
    print(f"MISP event {event_id}: {added} attributes added, {len(have)} already there")


if __name__ == "__main__":
    main()
