"""UC7: flag DNS exfiltration in dnsmasq logs by query-name length and Shannon entropy.

    python ait/dns_entropy.py <dnsmasq.log> [--follow] [--out findings.log]

For each source it counts queries whose longest label is >= 30 characters with entropy >= 4.0
bits per character, in 10-minute buckets. When a bucket reaches 5 such queries it writes one
syslog line that the Wazuh decoder "dfir-dnsexfil" reads (rule 100907):

  Feb  8 09:15:00 inet-firewall dfir-dnsexfil: src=... queries=5 window=600 max_entropy=5.12 sample=...

Thresholds were checked on the AIT data: 0.99 precision and 0.98-0.999 recall per query against
the AIT-LDSv2 line labels in the seven scenarios that contain exfiltration (see ait/results.md).
"""

import argparse
import sys
import time
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from dfir_soc.ait import DNS_QUERY, query_score, syslog_time  # noqa: E402

MIN_LEN, MIN_ENTROPY, PER_WINDOW, WINDOW = 30, 4.0, 5, 600


class Tracker:
    def __init__(self, out, host="inet-firewall"):
        self.out = out
        self.host = host
        self.buckets = defaultdict(lambda: [0, 0.0, ""])
        self.reported = set()

    def feed(self, line):
        m = DNS_QUERY.search(line)
        if not m:
            return
        qname, src = m.group(2), m.group(3)
        length, entropy = query_score(qname)
        if length < MIN_LEN or entropy < MIN_ENTROPY:
            return
        t = syslog_time(line)
        if t is None:
            return
        key = (src, int(t // WINDOW))
        b = self.buckets[key]
        b[0] += 1
        if entropy > b[1]:
            b[1], b[2] = entropy, qname
        if b[0] >= PER_WINDOW and key not in self.reported:
            self.reported.add(key)
            dt = datetime.fromtimestamp(t, timezone.utc)
            stamp = f"{dt:%b} {dt.day:2d} {dt:%H:%M:%S}"
            self.out.write(f"{stamp} {self.host} dfir-dnsexfil: src={src} queries={b[0]} window={WINDOW} "
                           f"max_entropy={b[1]:.2f} sample={b[2][:200]}\n")
            self.out.flush()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("log")
    ap.add_argument("--follow", action="store_true", help="keep reading new lines, like tail -f")
    ap.add_argument("--out", help="append findings here instead of stdout")
    args = ap.parse_args()
    out = open(args.out, "a", encoding="utf-8") if args.out else sys.stdout
    tracker = Tracker(out)
    with open(args.log, encoding="utf-8", errors="replace") as fh:
        while True:
            line = fh.readline()
            if line:
                tracker.feed(line)
            elif args.follow:
                time.sleep(0.5)
            else:
                break


if __name__ == "__main__":
    main()
