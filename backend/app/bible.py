"""Loads the Bible text files and looks up references like "Philippians 4:6-7"."""

import json
import re
from dataclasses import dataclass
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data" / "bible"

TRANSLATIONS = {
    "kjv": "King James Version",
    "web": "World English Bible",
}

# Extra spellings people commonly type, mapped to the official book name.
BOOK_ALIASES = {
    "psalm": "Psalms",
    "ps": "Psalms",
    "song of songs": "Song of Solomon",
    "songs": "Song of Solomon",
    "revelations": "Revelation",
    "gen": "Genesis",
    "matt": "Matthew",
    "rom": "Romans",
    "phil": "Philippians",
    "heb": "Hebrews",
    "prov": "Proverbs",
    "isa": "Isaiah",
    "jer": "Jeremiah",
}

REF_PATTERN = re.compile(r"^\s*(.+?)\s+(\d+):(\d+)(?:\s*-\s*(\d+))?\s*$")


class BibleReferenceError(ValueError):
    """Raised when a reference can't be parsed or doesn't exist."""


NEW_TESTAMENT_START = "Matthew"


@dataclass
class BookInfo:
    name: str
    testament: str      # "old" or "new"
    chapters: int


@dataclass
class ChapterRef:
    book: str
    chapter: int


@dataclass
class Chapter:
    book: str
    chapter: int
    translation: str
    verses: list[tuple[int, str]]    # (verse number, text); blank verses are left out
    previous: ChapterRef | None
    next: ChapterRef | None


@dataclass
class Passage:
    reference: str          # normalised, e.g. "Philippians 4:6-7"
    book: str
    chapter: int
    verse_start: int
    verse_end: int
    translation: str
    text: str


class Bible:
    def __init__(self, data_dir: Path = DATA_DIR):
        self._books: dict[str, dict[str, list[list[str]]]] = {}
        self.book_names: list[str] = []
        for tid in TRANSLATIONS:
            raw = json.loads((data_dir / f"{tid}.json").read_text(encoding="utf-8"))
            self._books[tid] = {b["name"]: b["chapters"] for b in raw["books"]}
            if not self.book_names:
                self.book_names = [b["name"] for b in raw["books"]]

        self._lookup = {self._key(n): n for n in self.book_names}
        for alias, name in BOOK_ALIASES.items():
            self._lookup[self._key(alias)] = name

        nt = self.book_names.index(NEW_TESTAMENT_START)
        first = self._books[next(iter(TRANSLATIONS))]
        self.books = [
            BookInfo(n, "old" if i < nt else "new", len(first[n]))
            for i, n in enumerate(self.book_names)
        ]
        # Every chapter in order, for previous/next navigation.
        self._chapter_order = [(b.name, c) for b in self.books for c in range(1, b.chapters + 1)]
        self._chapter_index = {key: i for i, key in enumerate(self._chapter_order)}

    @staticmethod
    def _key(name: str) -> str:
        return re.sub(r"[^a-z0-9]", "", name.lower())

    def resolve_book(self, name: str) -> str:
        book = self._lookup.get(self._key(name))
        if not book:
            raise BibleReferenceError(f"Unknown book: {name!r}")
        return book

    def get_chapter(self, book: str, chapter: int, translation: str = "kjv") -> Chapter:
        translation = translation.lower()
        if translation not in TRANSLATIONS:
            raise BibleReferenceError(f"Unknown translation: {translation!r}")
        name = self.resolve_book(book)
        chapters = self._books[translation][name]
        if not 1 <= chapter <= len(chapters):
            raise BibleReferenceError(f"{name} has {len(chapters)} chapters")
        verses = [(i + 1, t) for i, t in enumerate(chapters[chapter - 1]) if t]
        i = self._chapter_index[(name, chapter)]
        prev_ref = ChapterRef(*self._chapter_order[i - 1]) if i > 0 else None
        next_ref = ChapterRef(*self._chapter_order[i + 1]) if i + 1 < len(self._chapter_order) else None
        return Chapter(name, chapter, translation, verses, prev_ref, next_ref)

    def get_passage(self, reference: str, translation: str = "kjv") -> Passage:
        translation = translation.lower()
        if translation not in TRANSLATIONS:
            raise BibleReferenceError(f"Unknown translation: {translation!r}")

        m = REF_PATTERN.match(reference)
        if not m:
            raise BibleReferenceError(f"Couldn't read reference: {reference!r} (try 'John 3:16' or 'Psalm 23:1-4')")

        book = self.resolve_book(m.group(1))
        chapter, start = int(m.group(2)), int(m.group(3))
        end = int(m.group(4)) if m.group(4) else start
        if end < start:
            raise BibleReferenceError(f"Verse range goes backwards: {reference!r}")

        chapters = self._books[translation][book]
        if not 1 <= chapter <= len(chapters):
            raise BibleReferenceError(f"{book} has {len(chapters)} chapters")
        verses = chapters[chapter - 1]
        if not 1 <= start <= len(verses) or end > len(verses):
            raise BibleReferenceError(f"{book} {chapter} has {len(verses)} verses")

        # Some translations leave a verse blank (e.g. the WEB omits Acts 8:37); skip those.
        text = " ".join(v for v in verses[start - 1:end] if v)
        if not text:
            raise BibleReferenceError(f"{book} {chapter}:{start} isn't included in the {translation.upper()}")

        # A single psalm is "Psalm 23", even though the book is "Psalms".
        display_book = "Psalm" if book == "Psalms" else book
        normalised = f"{display_book} {chapter}:{start}" + (f"-{end}" if end != start else "")
        return Passage(normalised, book, chapter, start, end, translation, text)
