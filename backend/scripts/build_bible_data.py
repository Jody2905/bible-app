"""Build the compact Bible JSON files the API reads.

You only need to run this if you want to rebuild backend/data/bible/*.json
from the original public-domain sources:

  KJV: eng-kjv.osis.xml from https://github.com/seven1m/open-bibles
  WEB: eng-web.usfx.xml from https://github.com/seven1m/open-bibles (eBible.org)

Usage:
  python scripts/build_bible_data.py --kjv path/to/eng-kjv.osis.xml --web path/to/eng-web.usfx.xml

Output format (same for both translations):
  {"id": "kjv", "name": "...", "books": [{"name": "Genesis", "chapters": [["v1", "v2", ...], ...]}, ...]}
"""

import argparse
import json
import re
from pathlib import Path

BOOKS = [
    "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua", "Judges", "Ruth",
    "1 Samuel", "2 Samuel", "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra",
    "Nehemiah", "Esther", "Job", "Psalms", "Proverbs", "Ecclesiastes", "Song of Solomon",
    "Isaiah", "Jeremiah", "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos",
    "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah",
    "Malachi", "Matthew", "Mark", "Luke", "John", "Acts", "Romans", "1 Corinthians",
    "2 Corinthians", "Galatians", "Ephesians", "Philippians", "Colossians", "1 Thessalonians",
    "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "Philemon", "Hebrews", "James",
    "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude", "Revelation",
]

# OSIS book codes for the 66 books (the KJV file also contains the Apocrypha, which we skip).
OSIS_IDS = (
    "Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov "
    "Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark "
    "Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet "
    "2Pet 1John 2John 3John Jude Rev"
).split()

# USFX book codes for the 66 books, in the same order as BOOKS.
USFX_IDS = [
    "GEN", "EXO", "LEV", "NUM", "DEU", "JOS", "JDG", "RUT", "1SA", "2SA", "1KI", "2KI", "1CH",
    "2CH", "EZR", "NEH", "EST", "JOB", "PSA", "PRO", "ECC", "SNG", "ISA", "JER", "LAM", "EZK",
    "DAN", "HOS", "JOL", "AMO", "OBA", "JON", "MIC", "NAM", "HAB", "ZEP", "HAG", "ZEC", "MAL",
    "MAT", "MRK", "LUK", "JHN", "ACT", "ROM", "1CO", "2CO", "GAL", "EPH", "PHP", "COL", "1TH",
    "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAS", "1PE", "2PE", "1JN", "2JN", "3JN", "JUD",
    "REV",
]


def clean(text: str) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    return re.sub(r"\s+([,.;:!?’”])", r"\1", text)


def build_kjv(path: Path) -> list:
    s = path.read_text(encoding="utf-8")
    # Psalm titles and section headings live in <title> elements; drop them so verse 1 is clean.
    s = re.sub(r"<title\b[^>]*>.*?</title>", "", s, flags=re.S)
    books = {code: [] for code in OSIS_IDS}
    verse_re = re.compile(r'<verse osisID="([^".]+)\.(\d+)\.(\d+)"[^>]*sID="([^"]+)"[^>]*/>(.*?)<verse eID="\4"\s*/>', re.S)
    for m in verse_re.finditer(s):
        code, c, v = m.group(1), int(m.group(2)), int(m.group(3))
        if code not in books:
            continue
        chapters = books[code]
        while len(chapters) < c:
            chapters.append([])
        while len(chapters[c - 1]) < v - 1:
            chapters[c - 1].append("")
        chapters[c - 1].append(clean(re.sub(r"<[^>]+>", " ", m.group(5))))
    missing = [c for c, ch in books.items() if not ch]
    assert not missing, f"books missing from source: {missing}"
    return [{"name": name, "chapters": books[code]} for code, name in zip(OSIS_IDS, BOOKS)]


def build_web(path: Path) -> list:
    s = path.read_text(encoding="utf-8")
    # Drop footnotes, cross references, headings and other non-verse material.
    for tag in ("f", "x", "h", "toc", "id", "ide", "cl", "d", "cp", "vp", "s"):
        s = re.sub(rf"<{tag}\b[^>]*?/>", "", s)
        s = re.sub(rf"<{tag}\b[^>]*>.*?</{tag}>", "", s, flags=re.S)

    result = []
    book_re = re.compile(r'<book id="([^"]+)"[^>]*>(.*?)</book>', re.S)
    found = {m.group(1): m.group(2) for m in book_re.finditer(s)}
    for code, name in zip(USFX_IDS, BOOKS):
        body = found[code]
        chapters = []
        for cm in re.finditer(r'<c id="(\d+)"\s*/>(.*?)(?=<c id=|\Z)', body, re.S):
            verses = []
            for vm in re.finditer(r'<v id="(\d+)[^"]*"\s*/>(.*?)(?=<ve\s*/>|<v id=|\Z)', cm.group(2), re.S):
                v = int(vm.group(1))
                text = clean(re.sub(r"<[^>]+>", " ", vm.group(2)))
                while len(verses) < v - 1:
                    verses.append("")
                verses.append(text)
            chapters.append(verses)
        result.append({"name": name, "chapters": chapters})
    return result


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--kjv", type=Path, required=True)
    p.add_argument("--web", type=Path, required=True)
    p.add_argument("--out", type=Path, default=Path(__file__).resolve().parent.parent / "data" / "bible")
    args = p.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    for tid, name, books in (
        ("kjv", "King James Version", build_kjv(args.kjv)),
        ("web", "World English Bible", build_web(args.web)),
    ):
        count = sum(len(c) for b in books for c in b["chapters"])
        out = args.out / f"{tid}.json"
        out.write_text(json.dumps({"id": tid, "name": name, "books": books}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"{tid}: {count} verses -> {out}")


if __name__ == "__main__":
    main()
