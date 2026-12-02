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
    CategorySummary, CrisisResponse, GuidanceResponse, MatchRequest, MatchResponse,
    PassageResponse, Translation, TranslationId, Verse,
)

app = FastAPI(
    title="Bible App API",
    description="Tell it how you feel or what's on your mind, and get Bible verses, explanations, and a prayer.",
    version="0.1.0",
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
    if not result.category:
        return MatchResponse(
            matched=False,
            message="I couldn't quite tell what you're feeling. Pick one of these to get started.",
            also_consider=[_summary(c) for c in guidance.categories],
        )

    return MatchResponse(
        matched=True,
        matched_keywords=result.matched_keywords,
        guidance=_build_guidance(result.category, req.translation),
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
