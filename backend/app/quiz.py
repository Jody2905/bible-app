"""Chapter quizzes.

Every chapter gets a quiz:
  * Hand-written questions about meaning and story for well-known chapters
    (data/quizzes.json), used first.
  * Auto-made questions from the chapter's own text, to fill up to QUIZ_LENGTH:
      - "fill_blank": a verse with one important word removed
      - "what_next":  which verse comes right after this one?

The same chapter + translation always gives the same quiz (seeded randomness),
so a quiz doesn't change if the page reloads.
"""

import json
import random
import re
from dataclasses import dataclass
from pathlib import Path

from .bible import Bible, Chapter

QUIZ_FILE = Path(__file__).resolve().parent.parent / "data" / "quizzes.json"
QUIZ_LENGTH = 5
MAX_HAND_WRITTEN = 3

# Common words we never blank out or offer as answers.
STOPWORDS = set("""
a about above after again against all also am an and any are as at be because been before
being below between both but by came come could did do does doing down during each even
every few for from further had has have having he her here hers herself him himself his how
i if in into is it its itself just let like made make many may me might more most much must
my myself no nor not now of off on once one only or other our ours ourselves out over own
said same say saying says shall she should so some such than that the their theirs them
themselves then there these they this those through thus to too under unto until up upon
us very was we were what when where which while who whom why will with would ye yea yet you
your yours yourself yourselves thee thou thy thine hath doth art shalt wilt hast didst
neither either whatsoever whosoever therefore wherefore behold also because into among
again things thing went go goes going gone come cometh came saith spake
""".split())

WORD_RE = re.compile(r"[A-Za-z][A-Za-z’']*[A-Za-z]|[A-Za-z]")


@dataclass
class Question:
    id: str
    kind: str                 # "meaning", "fill_blank" or "what_next"
    prompt: str
    passage: str | None       # text shown with the question (verse with a blank, etc.)
    options: list[str]
    answer_index: int
    explanation: str
    reference: str | None


def _clean_word(w: str) -> str:
    return w.strip("’'")


def _candidate_words(text: str) -> list[str]:
    return [
        w for w in (_clean_word(m.group()) for m in WORD_RE.finditer(text))
        if len(w) >= 4 and w.lower() not in STOPWORDS and "’" not in w and "'" not in w
    ]


def _snippet(text: str, words: int = 12) -> str:
    parts = text.split()
    return text if len(parts) <= words else " ".join(parts[:words]) + "…"


def _ref(book: str, chapter: int, verse: int) -> str:
    return f"{'Psalm' if book == 'Psalms' else book} {chapter}:{verse}"


class QuizMaker:
    def __init__(self, bible: Bible, path: Path = QUIZ_FILE):
        self.bible = bible
        raw = json.loads(path.read_text(encoding="utf-8"))
        # Keys look like "John 3"; normalise the book part so "Psalm 23" finds "Psalms".
        self.hand_written: dict[tuple[str, int], list[dict]] = {}
        for key, questions in raw.items():
            book, chapter = key.rsplit(" ", 1)
            self.hand_written[(bible.resolve_book(book), int(chapter))] = questions

    def has_hand_written(self, book: str, chapter: int) -> bool:
        return (self.bible.resolve_book(book), chapter) in self.hand_written

    def make(self, book: str, chapter: int, translation: str = "kjv") -> tuple[Chapter, list[Question]]:
        ch = self.bible.get_chapter(book, chapter, translation)
        rng = random.Random(f"{ch.book}|{ch.chapter}|{translation}")
        questions: list[Question] = []

        for i, q in enumerate(self.hand_written.get((ch.book, ch.chapter), [])[:MAX_HAND_WRITTEN]):
            options = list(q["options"])
            correct = options[q["answer"]]
            rng.shuffle(options)
            questions.append(Question(
                id=f"m{i}", kind="meaning", prompt=q["prompt"], passage=None,
                options=options, answer_index=options.index(correct),
                explanation=q["explanation"], reference=q.get("ref"),
            ))

        # Alternate the two auto-made kinds until the quiz is full.
        used_verses: set[int] = set()
        makers = [self._fill_blank, self._what_next]
        attempts = 0
        while len(questions) < QUIZ_LENGTH and attempts < 20:
            maker = makers[attempts % 2]
            q = maker(ch, rng, used_verses, f"a{attempts}")
            if q:
                questions.append(q)
            attempts += 1
        return ch, questions

    def _distractor_pool(self, ch: Chapter) -> list[str]:
        """Words from this chapter, plus nearby chapters if it's very short."""
        texts = [t for _, t in ch.verses]
        if sum(len(_candidate_words(t)) for t in texts) < 30:
            for ref in (ch.previous, ch.next):
                if ref:
                    texts += [t for _, t in self.bible.get_chapter(ref.book, ref.chapter, ch.translation).verses]
        return [w for t in texts for w in _candidate_words(t)]

    def _fill_blank(self, ch: Chapter, rng: random.Random, used: set[int], qid: str) -> Question | None:
        choices = [(n, t) for n, t in ch.verses if n not in used and len(t.split()) >= 8 and _candidate_words(t)]
        if not choices:
            return None
        number, text = rng.choice(choices)
        # Count "Yahweh" and "Yahweh’s" as the same word.
        all_words = [re.sub(r"[’']s$", "", w.lower()) for w in WORD_RE.findall(text)]
        # Only blank a word that appears once, so the verse doesn't give the answer away.
        words = [w for w in _candidate_words(text) if all_words.count(w.lower()) == 1]
        if not words:
            used.add(number)
            return None
        # Prefer longer, more meaningful words.
        words.sort(key=len, reverse=True)
        answer = rng.choice(words[: max(1, min(3, len(words)))])

        verse_words = {w.lower() for w in _candidate_words(text)}
        pool: dict[str, str] = {}     # keyed by lowercase so "LORD" and "Lord" count once
        for w in self._distractor_pool(ch):
            if (w.lower() not in verse_words and w.lower() != answer.lower()
                    and w[0].isupper() == answer[0].isupper()):   # names with names, words with words
                pool.setdefault(w.lower(), w)
        pool_list = sorted(pool.values(), key=lambda w: (abs(len(w) - len(answer)), w))[:12]
        if len(pool_list) < 3:
            return None
        distractors = rng.sample(pool_list, 3)

        blanked = re.sub(rf"(?<![A-Za-z]){re.escape(answer)}(?![A-Za-z])", "_____", text, count=1)
        options = distractors + [answer]
        rng.shuffle(options)
        used.add(number)
        ref = _ref(ch.book, ch.chapter, number)
        return Question(
            id=qid, kind="fill_blank", prompt="Which word completes this verse?",
            passage=blanked, options=options, answer_index=options.index(answer),
            explanation=f"{ref} reads: “{text}”", reference=ref,
        )

    def _what_next(self, ch: Chapter, rng: random.Random, used: set[int], qid: str) -> Question | None:
        if len(ch.verses) < 5:
            return None
        pairs = [
            (ch.verses[i], ch.verses[i + 1]) for i in range(len(ch.verses) - 1)
            if ch.verses[i][0] not in used and ch.verses[i + 1][0] == ch.verses[i][0] + 1
        ]
        if not pairs:
            return None
        (n, text), (_, nxt) = rng.choice(pairs)
        answer = _snippet(nxt)
        # Psalms repeat refrains, so compare ignoring case and drop look-alikes.
        seen = {answer.lower()}
        others = []
        for m, t in ch.verses:
            snip = _snippet(t)
            if m not in (n, n + 1) and snip.lower() not in seen:
                seen.add(snip.lower())
                others.append(snip)
        if len(others) < 3:
            return None
        options = rng.sample(others, 3) + [answer]
        rng.shuffle(options)
        used.add(n)
        ref = _ref(ch.book, ch.chapter, n)
        return Question(
            id=qid, kind="what_next", prompt="Which verse comes right after this one?",
            passage=f"{text} ({ref})", options=options, answer_index=options.index(answer),
            explanation=f"Verse {n + 1} continues: “{nxt}”", reference=_ref(ch.book, ch.chapter, n + 1),
        )
