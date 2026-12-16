#!/bin/bash
# DFIR lab examiner demo: write one use case into a log the Wazuh manager watches,
# wait, then print the custom-rule alerts it raised.
#   copy in:  docker cp demo.sh single-node-wazuh.manager-1:/tmp/demo.sh
#   run:      docker exec single-node-wazuh.manager-1 bash /tmp/demo.sh uc5
# Uses the sample lines already in the manager: /tmp/ait_lt (AIT, harrison) and /tmp/lt (lab stories).
set -u
A=${ALERTS:-/var/ossec/logs/alerts/alerts.json}
PY=${PY:-/var/ossec/framework/python/bin/python3}
T=${AIT_LT:-/tmp/ait_lt}; L=${LT:-/tmp/lt}; AIT=${AIT_LOG:-/var/log/ait}; LAB=${LAB_LOG:-/var/log/dfir-lab.log}
now() { date '+%b %d %H:%M:%S'; }
lab() { sed "s/^[A-Z][a-z][a-z] [ 0-9][0-9] [0-9][0-9]:[0-9][0-9]:[0-9][0-9]/$(now)/" "$L/lt_$1.txt" >> "$LAB"; }
before=$(wc -l < "$A")
case "${1:-}" in
  uc1) cat "$T/uc1_sshd.txt" >> "$AIT/auth.log"; sleep 1; cat "$T/uc1_nmap_web.txt" >> "$AIT/intranet-access.log" ;;
  uc2|uc3) cat "$T/uc3_dirb.txt" >> "$AIT/intranet-access.log" ;;
  uc4) cat "$T/uc4_su_sudo.txt" >> "$AIT/auth.log" ;;
  uc5) cat "$T/uc5_webshell.txt" >> "$AIT/intranet-access.log" ;;
  uc6) cat "$T/uc6_stop_known.txt" >> "$AIT/audit.log"; sleep 1; cat "$T/uc6_stop_unknown.txt" >> "$AIT/audit.log" ;;
  uc6-known) cat "$T/uc6_stop_known.txt" >> "$AIT/audit.log" ;;
  uc7) cat "$T/uc7_dnsexfil.txt" >> "$AIT/dnsexfil.log" ;;
  travel) lab impossible-travel ;;
  bruteforce) lab failures-then-success ;;
  otherip) lab failure-ip-then-other-success ;;
  vpn) lab vpn-new-source ;;
  country) lab unusual-country ;;
  eicar-exec) lab eicar-executed ;;
  eicar-write) lab eicar-written ;;
  eicar-persist) lab eicar-persistence ;;
  benign) echo "$(now) lab-host dfir-lab: action=login result=success user=dave srcip=203.0.113.5 country=DE service=ssh sha256=- path=-" >> "$LAB" ;;
  *) echo "usage: demo.sh uc1|uc2|uc4|uc5|uc6|uc6-known|uc7|travel|bruteforce|otherip|vpn|country|eicar-exec|eicar-write|eicar-persist|benign"; exit 1 ;;
esac
echo "[$(date '+%H:%M:%S')] wrote '$1' lines; waiting ${WAIT:-15}s for Wazuh..."
sleep "${WAIT:-15}"
tail -n +"$((before + 1))" "$A" > /tmp/demo_new.json
"$PY" - <<'PYEOF'
import json
n = 0
for line in open("/tmp/demo_new.json", errors="replace"):
    try:
        a = json.loads(line)
    except ValueError:
        continue
    r = a.get("rule", {})
    rid = str(r.get("id", ""))
    if not (rid.isdigit() and 100100 <= int(rid) <= 100999):
        continue
    d = a.get("data", {})
    who = d.get("srcip") or d.get("srcuser") or d.get("dstuser") or ""
    mitre = ",".join((r.get("mitre") or {}).get("id", []))
    n += 1
    print(f"ALERT rule {rid} (level {r.get('level')}) {r.get('description')}  who={who}  mitre={mitre}  log={a.get('location', '')}")
if n == 0:
    print("No custom-rule alert. Expected for 'benign' and 'uc6-known'; otherwise see Troubleshooting.")
PYEOF
