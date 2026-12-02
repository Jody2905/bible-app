"""Bible App API.

Run locally:
    uvicorn app.main:app --reload
Then open http://127.0.0.1:8000/docs to try every endpoint in the browser.
"""

import os
import random
from datetime import date

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .bible import TRANSLATIONS, Bible, BibleReferenceError
from .guidance import Category, Guidance
from .models import (
    BookOut, CategorySummary, ChapterLink, ChapterResponse, ChapterVerse, CrisisResponse,
    GuidanceResponse, MatchRequest, MatchResponse, PassageResponse, QuizQuestion, QuizResponse,
    Translation, TranslationId, Verse,
)
from .quiz import QuizMaker

app = FastAPI(
    title="Abide API",
    description="Tell it how you feel or what's on your mind, and get Bible verses, explanations, and a prayer.",
    version="0.3.0",
)

# The React dev server (Phase 2) runs on a different port, so allow it to call the API.
allowed = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in allowed.split(",") if o.strip()],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

bible = Bible()
guidance = Guidance()
quizzes = QuizMaker(bible)


def _title(book: str, chapter: int) -> str:
    return f"{'Psalm' if book == 'Psalms' else book} {chapter}"


def _translation(tid: str) -> Translation:
    return Translation(id=tid, name=TRANSLATIONS[tid])


def _summary(cat: Category) -> CategorySummary:
    return CategorySummary(id=cat.id, type=cat.type, label=cat.label, emoji=cat.emoji)


def _build_guidance(cat: Category, tid: str) -> GuidanceResponse:
    verses = []
    for entry in cat.verses:
        p = bible.get_passage(entry.ref, tid)
        verses.append(Verse(reference=p.reference, text=p.text, note=entry.note))
    return GuidanceResponse(
        category=_summary(cat), translation=_translation(tid),
        intro=cat.intro, verses=verses, prayer=cat.prayer,
    )


@app.get("/api/health", tags=["meta"])
def health():
    return {"status": "ok"}


@app.get("/api/translations", response_model=list[Translation], tags=["meta"])
def list_translations():
    return [_translation(t) for t in TRANSLATIONS]


@app.get("/api/categories", response_model=list[CategorySummary], tags=["guidance"])
def list_categories(type: str | None = Query(None, pattern="^(feeling|topic)$", description="Filter to feelings or topics")):
    return [_summary(c) for c in guidance.categories if type is None or c.type == type]


@app.get("/api/guidance/{category_id}", response_model=GuidanceResponse, tags=["guidance"])
def get_guidance(category_id: str, translation: TranslationId = "kjv"):
    cat = guidance.get(category_id)
    if not cat:
        raise HTTPException(404, f"No feeling or topic called '{category_id}'. See /api/categories.")
    return _build_guidance(cat, translation)


@app.post("/api/match", response_model=MatchResponse, tags=["guidance"])
def match(req: MatchRequest):
    """Read what the user typed and pick the closest feeling/topic."""
    if guidance.is_crisis(req.text):
        p = bible.get_passage(guidance.crisis["verse_ref"], req.translation)
        return MatchResponse(
            matched=False,
            crisis=CrisisResponse(message=guidance.crisis["message"], verse=Verse(reference=p.reference, text=p.text)),
        )

    result = guidance.match(req.text)
    if not result.hits:
        return MatchResponse(
            matched=False,
            message="I couldn't quite tell what you're feeling. Pick one of these to get started.",
            also_consider=[_summary(c) for c in guidance.categories],
        )

    matches = [_build_guidance(h.category, req.translation) for h in result.hits]
    phrases = [h.category.summary for h in result.hits]
    return MatchResponse(
        matched=True,
        summary=f"You mentioned {' and '.join(phrases)}.",
        matched_keywords=result.matched_keywords,
        guidance=matches[0],
        matches=matches,
        also_consider=[_summary(c) for c in result.runners_up],
    )


@app.get("/api/verse", response_model=PassageResponse, tags=["bible"])
def get_verse(ref: str = Query(..., examples=["John 3:16"]), translation: TranslationId = "kjv"):
    """Look up any verse or short range, e.g. 'Psalm 23:1-6'."""
    try:
        p = bible.get_passage(ref, translation)
    except BibleReferenceError as e:
        raise HTTPException(400, str(e))
    return PassageResponse(reference=p.reference, translation=_translation(translation), text=p.text)


@app.get("/api/verse-of-the-day", response_model=Verse, tags=["bible"])
def verse_of_the_day(translation: TranslationId = "kjv"):
    """Same verse for everyone on a given day, picked from the curated list."""
    entries = [v for c in guidance.categories for v in c.verses]
    entry = random.Random(date.today().toordinal()).choice(entries)
    p = bible.get_passage(entry.ref, translation)
    return Verse(reference=p.reference, text=p.text, note=entry.note)


# --- Bible reader ------------------------------------------------------------

@app.get("/api/books", response_model=list[BookOut], tags=["reader"])
def list_books():
    return [BookOut(name=b.name, testament=b.testament, chapters=b.chapters) for b in bible.books]


@app.get("/api/chapter/{book}/{chapter}", response_model=ChapterResponse, tags=["reader"])
def get_chapter(book: str, chapter: int, translation: TranslationId = "kjv"):
    try:
        ch = bible.get_chapter(book, chapter, translation)
    except BibleReferenceError as e:
        raise HTTPException(404, str(e))
    link = lambda r: ChapterLink(book=r.book, chapter=r.chapter) if r else None
    return ChapterResponse(
        book=ch.book, chapter=ch.chapter, title=_title(ch.book, ch.chapter),
        translation=_translation(translation),
        verses=[ChapterVerse(number=n, text=t) for n, t in ch.verses],
        previous=link(ch.previous), next=link(ch.next),
        has_hand_written_quiz=quizzes.has_hand_written(ch.book, ch.chapter),
    )


@app.get("/api/quiz/{book}/{chapter}", response_model=QuizResponse, tags=["reader"])
def get_quiz(book: str, chapter: int, translation: TranslationId = "kjv"):
    """A 5-question quiz for any chapter. Answers are included so the app can give instant feedback."""
    try:
        ch, questions = quizzes.make(book, chapter, translation)
    except BibleReferenceError as e:
        raise HTTPException(404, str(e))
    return QuizResponse(
        book=ch.book, chapter=ch.chapter, title=_title(ch.book, ch.chapter),
        translation=_translation(translation),
        questions=[QuizQuestion(**q.__dict__) for q in questions],
    )
