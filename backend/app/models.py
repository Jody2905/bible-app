"""Request and response shapes for the API (these also power the /docs page)."""

from typing import Literal

from pydantic import BaseModel, Field

TranslationId = Literal["kjv", "web"]


class Translation(BaseModel):
    id: str
    name: str


class CategorySummary(BaseModel):
    id: str
    type: Literal["feeling", "topic"]
    label: str
    emoji: str


class Verse(BaseModel):
    reference: str
    text: str
    note: str | None = None


class GuidanceResponse(BaseModel):
    category: CategorySummary
    translation: Translation
    intro: str
    verses: list[Verse]
    prayer: str


class MatchRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1000, examples=["I'm so stressed about my exams"])
    translation: TranslationId = "kjv"


class CrisisResponse(BaseModel):
    message: str
    verse: Verse


class MatchResponse(BaseModel):
    matched: bool
    crisis: CrisisResponse | None = None
    matched_keywords: list[str] = []
    guidance: GuidanceResponse | None = None
    also_consider: list[CategorySummary] = []
    message: str | None = None


class PassageResponse(BaseModel):
    reference: str
    translation: Translation
    text: str
