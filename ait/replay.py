"""Replay one AIT scenario's attack window into the Wazuh manager, faster than real time.

    python ait/replay.py <ait_root> [scenario] [--speed 20] [--plan-only]

Builds a time-ordered plan from the scenario's raw logs (Apache access, auth.log, audit.log)
and the UC7 findings of ait/dns_entropy.py, from 60 s before the first phase to 10 minutes
after dnsteal starts. The plan is copied into the manager container and written by the
manager's own Python into /var/log/ait/*.log, which the manager reads as localfiles
(see wazuh/replay-localfiles.xml). Speed 20 turns the 2h20m harrison window into ~7 minutes.

Each line keeps its original time stamp. Wazuh correlation windows (frequency, ignore,
timeframe) run on the replay clock, so compressed time can only make them fire more readily.
"""

import argparse
import io
import json
import subprocess
from datetime import datetime, timezone
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from dfir_soc import ait  # noqa: E402
from dns_entropy import Tracker  # noqa: E402

CONTAINER = "single-node-wazuh.manager-1"
TARGETS = {"access": "/var/log/ait/intranet-access.log", "auth": "/var/log/ait/auth.log",
           "audit": "/var/log/ait/audit.log", "dns": "/var/log/ait/dnsexfil.log"}

WRITER = r'''
import json, sys, time
plan = json.load(open(sys.argv[1]))
speed = float(sys.argv[2])
handles = {k: open(v, "a") for k, v in plan["targets"].items()}
start = time.time()
for offset, target, line in plan["events"]:
    wait = start + offset / speed - time.time()
    if wait > 0:
        time.sleep(wait)
    handles[target].write(line if line.endswith("\n") else line + "\n")
    handles[target].flush()
print("replay finished", len(plan["events"]), "lines in", round(time.time() - start), "s", flush=True)
'''


def build_plan(root, scenario):
    phases = {n: (s, e) for n, s, e in ait.load_phases(Path(root) / "labels.csv")[scenario]}
    attack = [s for n, (s, e) in phases.items() if n not in ("dnsteal", "service_stop")]
    t0 = min(attack) - 60
    t1 = max(phases["dnsteal"][0], phases["service_stop"][1]) + 600
    year = datetime.fromtimestamp(t0, timezone.utc).year
    events = []

    def keep(t, target, line):
        if t is not None and t0 <= t <= t1:
            events.append((t - t0, target, line.rstrip("\n")))

    for line in ait.read_lines(ait.raw_files(root, scenario, "intranet_server/logs/apache2/*-access.log*")):
        keep(ait.apache_time(line), "access", line)
    for line in ait.read_lines(ait.raw_files(root, scenario, "intranet_server/logs/auth.log*")):
        keep(ait.syslog_time(line, year), "auth", line)
    for line in ait.read_lines(ait.raw_files(root, scenario, "*/logs/audit/audit.log*")):
        m = ait.AUDIT_TS.search(line)
        keep(float(m.group(1)) if m else None, "audit", line)
    buf = io.StringIO()
    tracker = Tracker(buf)
    for line in ait.read_lines(ait.raw_files(root, scenario, "inet-firewall/logs/dnsmasq.log*")):
        tracker.feed(line)
    for line in buf.getvalue().splitlines():
        keep(ait.syslog_time(line, year), "dns", line)
    events.sort(key=lambda e: e[0])
    return {"scenario": scenario, "t0": t0, "t1": t1, "targets": TARGETS, "events": events}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("scenario", nargs="?", default="harrison")
    ap.add_argument("--speed", type=float, default=20.0)
    ap.add_argument("--plan-only", action="store_true")
    args = ap.parse_args()
    plan = build_plan(args.root, args.scenario)
    counts = {}
    for _o, target, _l in plan["events"]:
        counts[target] = counts.get(target, 0) + 1
    span = plan["t1"] - plan["t0"]
    print(f"{args.scenario}: {len(plan['events'])} lines {counts}, {span / 60:.0f} min of logs, "
          f"~{span / args.speed / 60:.1f} min at {args.speed:g}x")
    out = Path(__file__).resolve().parent / f"replay_{args.scenario}.json"
    out.write_text(json.dumps(plan), encoding="utf-8")
    (out.parent / "replay_writer.py").write_text(WRITER, encoding="utf-8")
    if args.plan_only:
        return
    for src, dst in ((out, "/tmp/replay.json"), (out.parent / "replay_writer.py", "/tmp/replay_writer.py")):
        subprocess.run(["docker", "cp", str(src), f"{CONTAINER}:{dst}"], check=True)
    subprocess.run(["docker", "exec", "-d", CONTAINER, "bash", "-c",
                    f"/var/ossec/framework/python/bin/python3 /tmp/replay_writer.py /tmp/replay.json {args.speed} "
                    "> /tmp/replay.out 2>&1"], check=True)
    print("replay started in the manager; progress: docker exec", CONTAINER, "cat /tmp/replay.out")


if __name__ == "__main__":
    main()
