"""Curated feelings/topics and the rule-based matcher that reads what the user typed.

How matching works (still rules, no AI):
  1. Split the text into words and reduce each to a simple stem, so "worried",
     "worries" and "worrying" all match the keyword "worry".
  2. Look for every keyword phrase, longest phrases first. Words already used by a
     longer phrase can't be reused, so "fall back into sin" counts for Temptation
     and the word "sin" doesn't also count for Guilty.
  3. Skip a keyword if it's negated just before it ("I'm not happy").
  4. Score each category (longer phrases score more) and return the top two, so
     "I feel anxious because I might fall back into sin" gives Anxious + Temptation.
"""

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

GUIDANCE_FILE = Path(__file__).resolve().parent.parent / "data" / "guidance.json"

NEGATIONS = {"not", "no", "never", "dont", "don't", "isnt", "isn't", "arent", "aren't",
             "wasnt", "wasn't", "barely", "hardly", "nor", "without"}
NEGATION_WINDOW = 3     # how many words before a keyword we check for "not", "never", ...
MAX_MATCHES = 2         # how many feelings/topics one message can return


@dataclass
class VerseEntry:
    ref: str
    note: str


@dataclass
class Category:
    id: str
    type: str            # "feeling" or "topic"
    label: str
    emoji: str
    summary: str         # e.g. "feeling anxious", used to build "You mentioned ..."
    keywords: list[str]
    intro: str
    verses: list[VerseEntry]
    prayer: str


@dataclass
class Hit:
    category: Category
    score: int
    keywords: list[str]
    first_position: int  # where in the text it was first mentioned


@dataclass
class MatchResult:
    hits: list[Hit] = field(default_factory=list)       # best matches, in the order mentioned
    runners_up: list[Category] = field(default_factory=list)

    @property
    def category(self) -> Category | None:
        return self.hits[0].category if self.hits else None

    @property
    def matched_keywords(self) -> list[str]:
        return [k for h in self.hits for k in h.keywords]


def stem(word: str) -> str:
    """A tiny suffix-stripper. It doesn't need to be correct English, only consistent,
    because keywords and user text go through the same function."""
    w = word.lower().replace("’", "'")
    if w.endswith("'s"):
        w = w[:-2]
    w = w.replace("'", "")
    if len(w) > 4 and w.endswith("ies"):
        return w[:-3] + "y"
    if len(w) > 4 and w.endswith("ied"):
        return w[:-3] + "y"
    if len(w) > 5 and w.endswith("ing"):
        w = w[:-3]
    elif len(w) > 4 and w.endswith("ed"):
        w = w[:-2]
    elif len(w) > 4 and w.endswith("sses"):
        w = w[:-2]
    elif len(w) > 3 and w.endswith("s") and not w.endswith("ss"):
        w = w[:-1]
    # "stopping" -> "stopp" -> "stop", "fallen" stays
    if len(w) > 3 and w[-1] == w[-2] and w[-1] not in "lsz":
        w = w[:-1]
    return w


def tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z]+(?:['’][a-z]+)?", text.lower())


class Guidance:
    def __init__(self, path: Path = GUIDANCE_FILE):
        raw = json.loads(path.read_text(encoding="utf-8"))
        self.categories: list[Category] = [
            Category(
                id=c["id"], type=c["type"], label=c["label"], emoji=c["emoji"],
                summary=c["summary"], keywords=c["keywords"], intro=c["intro"],
                verses=[VerseEntry(**v) for v in c["verses"]], prayer=c["prayer"],
            )
            for c in raw["categories"]
        ]
        self.by_id = {c.id: c for c in self.categories}
        self.crisis = raw["crisis"]

        # Every (keyword, its stems, category), longest phrases first.
        self._phrases = sorted(
            (
                (kw, [stem(t) for t in tokenize(kw)], cat)
                for cat in self.categories
                for kw in cat.keywords
            ),
            key=lambda p: -len(p[1]),
        )
        self._crisis_phrases = [[stem(t) for t in tokenize(k)] for k in self.crisis["keywords"]]

    def get(self, category_id: str) -> Category | None:
        return self.by_id.get(category_id.lower())

    @staticmethod
    def _find(needle: list[str], hay: list[str], start: int = 0) -> int:
        n = len(needle)
        for i in range(start, len(hay) - n + 1):
            if hay[i:i + n] == needle:
                return i
        return -1

    def is_crisis(self, text: str) -> bool:
        stems = [stem(t) for t in tokenize(text)]
        return any(self._find(p, stems) >= 0 for p in self._crisis_phrases if p)

    def _negated(self, raw_tokens: list[str], index: int) -> bool:
        window = raw_tokens[max(0, index - NEGATION_WINDOW):index]
        if any(t.replace("’", "'") in NEGATIONS for t in window):
            return True
        return " ".join(window[-2:]) == "no longer"

    def match(self, text: str) -> MatchResult:
        raw_tokens = tokenize(text)
        stems = [stem(t) for t in raw_tokens]
        used = [False] * len(stems)

        found: dict[str, Hit] = {}
        for kw, kw_stems, cat in self._phrases:
            if not kw_stems:
                continue
            pos = self._find(kw_stems, stems)
            while pos >= 0:
                span = range(pos, pos + len(kw_stems))
                # The phrase itself may contain a negation ("not happy", "can't sleep"),
                # so only look at words *before* it.
                if not any(used[i] for i in span) and not self._negated(raw_tokens, pos):
                    for i in span:
                        used[i] = True
                    hit = found.setdefault(cat.id, Hit(cat, 0, [], pos))
                    hit.score += len(kw_stems)
                    hit.keywords.append(kw)
                    hit.first_position = min(hit.first_position, pos)
                pos = self._find(kw_stems, stems, pos + 1)

        if not found:
            return MatchResult()

        order = {c.id: i for i, c in enumerate(self.categories)}
        ranked = sorted(found.values(), key=lambda h: (-h.score, h.category.type != "feeling", order[h.category.id]))
        top = sorted(ranked[:MAX_MATCHES], key=lambda h: h.first_position)
        return MatchResult(hits=top, runners_up=[h.category for h in ranked[MAX_MATCHES:MAX_MATCHES + 2]])
