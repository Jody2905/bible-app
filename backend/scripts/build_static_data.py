"""Export the backend's data as static files for the GitHub Pages version of the frontend.

The website can't run Python, so it reads these JSON files instead and does the
matching and quizzes in the browser. The backend's data folder stays the single
source of truth: change guidance.json or quizzes.json there, run this script, commit.

Usage (from the backend folder):
    python scripts/build_static_data.py

Writes to ../frontend/public/data/:
    books.json                    all 66 books (name, testament, chapter count, file slug)
    kjv/<slug>.json, web/<slug>.json   one file per book, so a chapter loads fast
    guidance.json                 feelings/topics with verse text already filled in for both translations
    quizzes.json                  hand-written quiz questions (copied as-is)
"""

import json
import re
import shutil
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))

from app.bible import TRANSLATIONS, Bible  # noqa: E402

OUT = BACKEND.parent / "frontend" / "public" / "data"


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def write(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main() -> None:
    bible = Bible()
    if OUT.exists():
        shutil.rmtree(OUT)

    books = [{"name": b.name, "testament": b.testament, "chapters": b.chapters, "slug": slug(b.name)} for b in bible.books]
    write(OUT / "books.json", books)

    for tid in TRANSLATIONS:
        raw = json.loads((BACKEND / "data" / "bible" / f"{tid}.json").read_text(encoding="utf-8"))
        for book in raw["books"]:
            write(OUT / tid / f"{slug(book['name'])}.json", book["chapters"])

    guidance = json.loads((BACKEND / "data" / "guidance.json").read_text(encoding="utf-8"))
    for cat in guidance["categories"]:
        for v in cat["verses"]:
            passages = {t: bible.get_passage(v["ref"], t) for t in TRANSLATIONS}
            v["reference"] = passages["kjv"].reference
            v["text"] = {t: p.text for t, p in passages.items()}
            del v["ref"]
    crisis = guidance["crisis"]
    passages = {t: bible.get_passage(crisis["verse_ref"], t) for t in TRANSLATIONS}
    crisis["verse"] = {"reference": passages["kjv"].reference, "text": {t: p.text for t, p in passages.items()}}
    del crisis["verse_ref"]
    guidance["translations"] = [{"id": t, "name": n} for t, n in TRANSLATIONS.items()]
    write(OUT / "guidance.json", guidance)

    shutil.copy(BACKEND / "data" / "quizzes.json", OUT / "quizzes.json")

    size = sum(f.stat().st_size for f in OUT.rglob("*.json"))
    print(f"Wrote {len(list(OUT.rglob('*.json')))} files ({size / 1e6:.1f} MB) to {OUT}")


if __name__ == "__main__":
    main()
