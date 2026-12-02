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
    summary: str | None = Field(None, description='e.g. "You mentioned feeling anxious and struggling with temptation."')
    matched_keywords: list[str] = []
    guidance: GuidanceResponse | None = Field(None, description="The first match (same as matches[0]).")
    matches: list[GuidanceResponse] = Field([], description="Up to two feelings/topics found in the text, in the order mentioned.")
    also_consider: list[CategorySummary] = []
    message: str | None = None


class PassageResponse(BaseModel):
    reference: str
    translation: Translation
    text: str


class BookOut(BaseModel):
    name: str
    testament: Literal["old", "new"]
    chapters: int


class ChapterLink(BaseModel):
    book: str
    chapter: int


class ChapterVerse(BaseModel):
    number: int
    text: str


class ChapterResponse(BaseModel):
    book: str
    chapter: int
    title: str                # e.g. "Psalm 23", "John 3"
    translation: Translation
    verses: list[ChapterVerse]
    previous: ChapterLink | None
    next: ChapterLink | None
    has_hand_written_quiz: bool


class QuizQuestion(BaseModel):
    id: str
    kind: Literal["meaning", "fill_blank", "what_next"]
    prompt: str
    passage: str | None
    options: list[str]
    answer_index: int
    explanation: str
    reference: str | None


class QuizResponse(BaseModel):
    book: str
    chapter: int
    title: str
    translation: Translation
    questions: list[QuizQuestion]
