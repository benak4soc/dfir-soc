"""Read single members of a large remote zip (AIT-LDSv2 on Zenodo) with HTTP range requests.

    python ait/remotezip.py list <url> [filter]
    python ait/remotezip.py get  <url> <member> <dest>

Only the central directory and the requested members are downloaded.
"""

import io
import sys
import zipfile
from urllib import request

CHUNK = 4 * 1024 * 1024


class RangeFile(io.RawIOBase):
    def __init__(self, url):
        self.url = url
        self.pos = 0
        head = request.urlopen(request.Request(url, headers={"Range": "bytes=0-0"}), timeout=60)
        self.size = int(head.headers["Content-Range"].split("/")[-1])
        self.cache_start = -1
        self.cache = b""

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        if whence == 0:
            self.pos = offset
        elif whence == 1:
            self.pos += offset
        else:
            self.pos = self.size + offset
        return self.pos

    def _fill(self, start):
        end = min(start + CHUNK, self.size) - 1
        for attempt in range(5):
            try:
                req = request.Request(self.url, headers={"Range": f"bytes={start}-{end}"})
                with request.urlopen(req, timeout=120) as resp:
                    self.cache = resp.read()
                self.cache_start = start
                return
            except OSError:
                if attempt == 4:
                    raise

    def readinto(self, buf):
        if self.pos >= self.size:
            return 0
        if not (self.cache_start <= self.pos < self.cache_start + len(self.cache)):
            self._fill(self.pos)
        off = self.pos - self.cache_start
        n = min(len(buf), len(self.cache) - off)
        buf[:n] = self.cache[off:off + n]
        self.pos += n
        return n


def open_zip(url):
    return zipfile.ZipFile(io.BufferedReader(RangeFile(url), buffer_size=CHUNK))


def main():
    cmd, url = sys.argv[1], sys.argv[2]
    zf = open_zip(url)
    if cmd == "list":
        flt = sys.argv[3] if len(sys.argv) > 3 else ""
        for info in zf.infolist():
            if flt in info.filename:
                print(f"{info.file_size / 1e6:10.1f} MB  {info.filename}")
    elif cmd == "get":
        member, dest = sys.argv[3], sys.argv[4]
        with zf.open(member) as src, open(dest, "wb") as out:
            while True:
                block = src.read(CHUNK)
                if not block:
                    break
                out.write(block)
        print(f"wrote {dest}")


if __name__ == "__main__":
    main()
