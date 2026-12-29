"""Build a personal, offline Hanami ZIP from the two published N3 workbooks.
No networking. Never put input files or the generated archive under the repository.
Requires pdfplumber and Poppler pdftoppm. Usage in docs/JLPT_BANK.md.
"""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unicodedata
from zipfile import ZipFile, ZipInfo, ZIP_STORED

import pdfplumber

COUNTS = {
    2012: [[8, 6, 9, 5, 5], [13, 5, 5], [4, 6, 4, 2], [6, 6, 3, 4, 8]],
    2018: [[8, 6, 11, 5, 5], [13, 5, 5], [4, 6, 4, 2], [6, 6, 3, 4, 9]],
}
SOURCES = """Personal study only. Do not redistribute.
Source: Official Worldwide Japanese-Language Proficiency Test Website (https://www.jlpt.jp/)
Japan Foundation & Japan Educational Exchanges and Services.
N3 Official Practice Workbook, 2012 and 2018 editions. Years indicate publication, not test sessions.
https://www.jlpt.jp/e/samples/sampleindex.html
https://www.jlpt.jp/e/policy.html
2012 listening questions split by JLPT Boot Camp (questions only, no intermission).
https://jlptbootcamp.com/2013/02/the-official-jlpt-n3-practice-workbook/
2018 listening questions: individual recordings via LearnWithSubs.
https://learnwithsubs.uk/en/jlpt/n3/2016-12/listening
Matched to the published 2018 transcript and answer sheet.
The label on the third-party page does not establish the original exam date.
"""


def extract_keys(path, year):
    """Check all numbered columns; never grade an example as an actual item."""
    tables = []
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            tables.extend(page.extract_tables())
    for part, sizes in zip("VGRL", COUNTS[year], strict=True):
        answer = []
        number = 24 if part == "R" else 1
        for group, size in enumerate(sizes, 1):
            rows = tables.pop(0)
            if len(rows) not in (2, 4):
                raise ValueError("Unexpected table")
            numbers, keys = [], []
            for top, bottom in zip(rows[::2], rows[1::2], strict=True):
                for label, key in zip(top, bottom, strict=True):
                    if not label and not key:
                        continue
                    if label == "例" and part == "L" and not numbers:
                        continue
                    numbers.append(int(label))
                    keys.append(int(unicodedata.normalize("NFKC", key)))
            if part == "L":
                number = 1
            limit = 3 if part == "L" and group > 3 else 4
            if numbers != list(range(number, number + size)) or any(k < 1 or k > limit for k in keys):
                raise ValueError(f"Check {year} {part} group {group}")
            number += size
            answer.extend(keys)
        yield part, bytes(answer)
    if tables:
        raise ValueError("Unused answer table")


def build(source, target):
    repo = Path(__file__).resolve().parents[2]
    if source.is_relative_to(repo) or target.is_relative_to(repo):
        raise ValueError("Keep personal materials outside the repository")
    if target.exists():
        raise FileExistsError(target)
    files = {}
    with TemporaryDirectory() as tmp, ZipFile(target, "x", compression=ZIP_STORED) as archive:
        def store(name, data):
            if name in files or not data or not name.isascii():
                raise ValueError(name)
            entry = ZipInfo(name)
            archive.writestr(entry, data)
            # ZIP_STORED entries can be opened independently via File.slice().
            start = entry.header_offset + 30 + len(name)
            files[name] = [start, len(data), hashlib.sha256(data).hexdigest()]

        store("SOURCE.txt", SOURCES.encode())
        for year in COUNTS:
            for part in ("V", "G", "R", "L", "script"):
                pdf = source / f"{year}-N3{part}.pdf"
                stem = f"{year}-{part}"
                subprocess.run(["pdftoppm", "-scale-to", "1900", "-gray", "-png",
                                str(pdf), str(Path(tmp) / stem)], check=True)
                pages = sorted(Path(tmp).glob(stem + "-*.png"))
                expected = {"V": 7, "G": 9, "R": 12, "L": 15 + int(year == 2018),
                            "script": 12 + int(year == 2018)}[part]
                if len(pages) != expected:
                    raise ValueError(stem)
                for i, page in enumerate(pages, 1):
                    if i <= 2 and part in ("V", "G", "L"):
                        continue  # omit booklet covers and blank backs
                    store(f"{year}/{part}{i}.png", page.read_bytes())
            for part, keys in extract_keys(source / f"{year}-N3answer.pdf", year):
                store(f"{year}/{part}.key", keys)
        digests = set()
        for year, counts in COUNTS.items():
            for group, count in enumerate(counts[3], 1):
                for item in range(1, count + 1):
                    name = f"L{group}-{item}.mp3"
                    data = (source / f"{year}-{name}").read_bytes()
                    digest = hashlib.sha256(data).digest()
                    if (len(data) < 4096 or not (data.startswith(b"ID3") or data[0] == 255)
                            or digest in digests):
                        raise ValueError(f"Invalid or duplicate recording: {year}/{name}")
                    digests.add(digest)
                    store(f"{year}/{name}", data)
        index = json.dumps(files, separators=(",", ":")).encode()
        store("index.json", index)
        offset, length, digest = files["index.json"]
    with ZipFile(target) as archive:
        if archive.testzip() is not None:
            raise ValueError("Archive CRC mismatch")
    print(json.dumps(dict(offset=offset, length=length, digest=digest, bytes=target.stat().st_size)))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("target", type=Path)
    args = parser.parse_args()
    build(args.source.resolve(), args.target.resolve())
