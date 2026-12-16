"""Fetch only the AIT-LDSv2 raw logs the lab rules read, for each scenario, by HTTP range requests.

    python ait/fetch_raw.py <dest_dir> [scenario ...]

Files: intranet server Apache access and auth logs, every host's audit log, and the
inet-firewall dnsmasq log. About 100 MB per scenario instead of 7-25 GB zips.
"""

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from remotezip import CHUNK, open_zip  # noqa: E402

SCENARIOS = ["fox", "harrison", "russellmitchell", "santos", "shaw", "wardbeck", "wheeler", "wilson"]
URL = "https://zenodo.org/records/5789064/files/{}.zip"
WANT = re.compile(
    r"^labels/inet-firewall/logs/dnsmasq\.log(\.\d+)?$|^gather/("
    r"intranet_server/logs/apache2/[^/]*-access\.log(\.\d+)?"
    r"|intranet_server/logs/auth\.log(\.\d+)?"
    r"|[^/]+/logs/audit/audit\.log(\.\d+)?"
    r"|inet-firewall/logs/dnsmasq\.log(\.\d+)?"
    r"|attacker_0/logs/attacks\.log"
    r")$"
)


def fetch(scenario, dest):
    zf = open_zip(URL.format(scenario))
    for info in zf.infolist():
        if not WANT.match(info.filename):
            continue
        target = dest / scenario / info.filename
        if target.exists() and target.stat().st_size == info.file_size:
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        with zf.open(info) as src, open(target, "wb") as out:
            while True:
                block = src.read(CHUNK)
                if not block:
                    break
                out.write(block)
        print(f"{scenario}: {info.filename} {info.file_size / 1e6:.1f} MB", flush=True)


def main():
    dest = Path(sys.argv[1])
    for scenario in sys.argv[2:] or SCENARIOS:
        fetch(scenario, dest)
    print("done", flush=True)


if __name__ == "__main__":
    main()
