import uuid
from datetime import date, datetime, timedelta
from typing import Annotated, Literal

from pydantic import AwareDatetime, Field, model_validator

from app.schemas.common import ApiModel

MOOD_TAGS = ("work", "family", "friends", "study", "health", "money")
MoodTag = Literal["work", "family", "friends", "study", "health", "money"]
Rating = Annotated[int, Field(ge=1, le=5)]
Note = Annotated[str, Field(max_length=2000)]


# ---------- water ----------


class WaterCreate(ApiModel):
    amount_ml: Annotated[int, Field(ge=1, le=5000)]
    logged_at: AwareDatetime | None = None


class WaterUpdate(ApiModel):
    amount_ml: Annotated[int, Field(ge=1, le=5000)]


class WaterOut(ApiModel):
    id: uuid.UUID
    log_date: date
    logged_at: datetime
    amount_ml: int


# ---------- sleep ----------


def _check_sleep(bed_at: datetime, wake_at: datetime) -> None:
    if wake_at <= bed_at:
        raise ValueError("Wake time must be after bedtime.")
    if wake_at - bed_at > timedelta(hours=24):
        raise ValueError("A night of sleep can't be longer than 24 hours.")


class SleepCreate(ApiModel):
    bed_at: AwareDatetime
    wake_at: AwareDatetime
    quality: Rating | None = None

    @model_validator(mode="after")
    def _times(self) -> "SleepCreate":
        _check_sleep(self.bed_at, self.wake_at)
        return self


class SleepUpdate(ApiModel):
    bed_at: AwareDatetime | None = None
    wake_at: AwareDatetime | None = None
    quality: Rating | None = None


class SleepOut(ApiModel):
    id: uuid.UUID
    log_date: date
    bed_at: datetime
    wake_at: datetime
    duration_minutes: int
    quality: int | None


# ---------- mood ----------


class MoodCreate(ApiModel):
    mood: Rating
    energy: Rating | None = None
    tags: Annotated[list[MoodTag], Field(max_length=6)] = []
    note: Note | None = None
    logged_at: AwareDatetime | None = None


class MoodUpdate(ApiModel):
    mood: Rating | None = None
    energy: Rating | None = None
    tags: Annotated[list[MoodTag], Field(max_length=6)] | None = None
    note: Note | None = None


class MoodOut(ApiModel):
    id: uuid.UUID
    log_date: date
    logged_at: datetime
    mood: int
    energy: int | None
    tags: list[str]
    note: str | None
