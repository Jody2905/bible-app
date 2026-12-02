"""Curated feelings/topics and the rule-based matcher that picks one from free text."""

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

GUIDANCE_FILE = Path(__file__).resolve().parent.parent / "data" / "guidance.json"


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
    keywords: list[str]
    intro: str
    verses: list[VerseEntry]
    prayer: str


@dataclass
class MatchResult:
    category: Category | None
    score: int
    matched_keywords: list[str] = field(default_factory=list)
    runners_up: list[Category] = field(default_factory=list)


def _normalise(text: str) -> str:
    text = text.lower().replace("’", "'")
    return re.sub(r"\s+", " ", text).strip()


def _phrase_pattern(phrase: str) -> re.Pattern:
    # Whole-word / whole-phrase match, so "sad" doesn't match "saddle".
    return re.compile(r"(?<![a-z'])" + re.escape(_normalise(phrase)) + r"(?![a-z])")


class Guidance:
    def __init__(self, path: Path = GUIDANCE_FILE):
        raw = json.loads(path.read_text(encoding="utf-8"))
        self.categories: list[Category] = [
            Category(
                id=c["id"], type=c["type"], label=c["label"], emoji=c["emoji"],
                keywords=c["keywords"], intro=c["intro"],
                verses=[VerseEntry(**v) for v in c["verses"]], prayer=c["prayer"],
            )
            for c in raw["categories"]
        ]
        self.by_id = {c.id: c for c in self.categories}
        self.crisis = raw["crisis"]

        self._patterns = {c.id: [(k, _phrase_pattern(k)) for k in c.keywords] for c in self.categories}
        self._crisis_patterns = [_phrase_pattern(k) for k in self.crisis["keywords"]]

    def get(self, category_id: str) -> Category | None:
        return self.by_id.get(category_id.lower())

    def is_crisis(self, text: str) -> bool:
        t = _normalise(text)
        return any(p.search(t) for p in self._crisis_patterns)

    def match(self, text: str) -> MatchResult:
        """Score every category by keyword hits and return the best one.

        Multi-word phrases count for more than single words, since
        "can't sleep" says more than "sleep" alone.
        """
        t = _normalise(text)
        scored = []
        for cat in self.categories:
            hits = [k for k, p in self._patterns[cat.id] if p.search(t)]
            score = sum(1 + k.count(" ") for k in hits)
            # A user typing the category name itself ("lonely", "peace") is a strong signal.
            if _phrase_pattern(cat.id).search(t):
                score += 1
            if score:
                scored.append((score, cat, hits))

        if not scored:
            return MatchResult(category=None, score=0)

        # Highest score wins; ties go to feelings first, then the order in guidance.json.
        order = {c.id: i for i, c in enumerate(self.categories)}
        scored.sort(key=lambda s: (-s[0], s[1].type != "feeling", order[s[1].id]))
        best_score, best, hits = scored[0]
        return MatchResult(
            category=best,
            score=best_score,
            matched_keywords=hits,
            runners_up=[c for _, c, _ in scored[1:3]],
        )
