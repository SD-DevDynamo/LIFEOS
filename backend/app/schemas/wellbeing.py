import uuid
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import Field, model_validator

from app.schemas.common import ApiModel

StressKind = Literal["daily", "pss10"]
Answer = Annotated[int, Field(ge=0, le=4)]
Book = Literal["ramayana", "bible_kjv", "bible_web"]
# "kanda/sarga" for the Ramayana, "book-slug/chapter" for the Bible.
Position = Annotated[str, Field(pattern=r"^[a-z0-9-]{1,24}/\d{1,3}$", max_length=40)]


class StressQuestion(ApiModel):
    text: str


class StressForm(ApiModel):
    kind: StressKind
    title: str
    prompt: str
    scale: list[str]
    questions: list[StressQuestion]
    max_score: int


class StressCreate(ApiModel):
    kind: StressKind = "daily"
    answers: list[Answer]
    note: Annotated[str, Field(max_length=2000)] | None = None
    log_date: date | None = None

    @model_validator(mode="after")
    def _count(self) -> "StressCreate":
        expected = 6 if self.kind == "daily" else 10
        if len(self.answers) != expected:
            raise ValueError(f"Please answer all {expected} questions.")
        return self


class StressOut(ApiModel):
    id: uuid.UUID
    kind: StressKind
    log_date: date
    answers: list[int]
    score: int
    max_score: int
    level: Literal["low", "moderate", "high"]
    note: str | None
    tip: str | None
    created_at: datetime


class ProgressSet(ApiModel):
    position: Position


class ProgressOut(ApiModel):
    book: Book
    position: str
    updated_at: datetime


class BookmarkCreate(ApiModel):
    position: Position
    verse: Annotated[int, Field(ge=1, le=1000)]
    excerpt: Annotated[str, Field(max_length=300)] | None = None


class BookmarkOut(ApiModel):
    id: uuid.UUID
    book: Book
    position: str
    verse: int
    excerpt: str | None
    created_at: datetime


class ReadingOut(ApiModel):
    progress: list[ProgressOut]
    bookmarks: list[BookmarkOut]
