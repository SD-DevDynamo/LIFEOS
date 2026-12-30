import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import Field, field_validator, model_validator

from app.schemas.common import ApiModel

# ---------- diary ----------


class DiaryCreate(ApiModel):
    entry_date: date | None = None
    title: Annotated[str, Field(max_length=200)] | None = None
    body: Annotated[str, Field(min_length=1, max_length=20000)]


class DiaryUpdate(ApiModel):
    entry_date: date | None = None
    title: Annotated[str, Field(max_length=200)] | None = None
    body: Annotated[str, Field(min_length=1, max_length=20000)] | None = None


class DiaryOut(ApiModel):
    id: uuid.UUID
    entry_date: date
    title: str | None
    body: str
    created_at: datetime
    updated_at: datetime


# ---------- cycle ----------

Flow = Literal["light", "medium", "heavy"]
SYMPTOMS = ("cramps", "headache", "bloating", "tiredness", "mood swings", "acne", "back pain")
Symptom = Literal["cramps", "headache", "bloating", "tiredness", "mood swings", "acne", "back pain"]


class PersonCreate(ApiModel):
    name: Annotated[str, Field(min_length=1, max_length=60)]
    relation: Annotated[str, Field(max_length=40)] | None = None
    is_self: bool = False
    cycle_days: Annotated[int, Field(ge=15, le=60)] = 28
    period_days: Annotated[int, Field(ge=1, le=15)] = 5


class PersonUpdate(ApiModel):
    name: Annotated[str, Field(min_length=1, max_length=60)] | None = None
    relation: Annotated[str, Field(max_length=40)] | None = None
    cycle_days: Annotated[int, Field(ge=15, le=60)] | None = None
    period_days: Annotated[int, Field(ge=1, le=15)] | None = None


class PeriodCreate(ApiModel):
    start_date: date
    end_date: date | None = None
    flow: Flow | None = None
    symptoms: list[Symptom] = []
    note: Annotated[str, Field(max_length=1000)] | None = None

    @model_validator(mode="after")
    def _dates(self) -> "PeriodCreate":
        if self.end_date is not None:
            days = (self.end_date - self.start_date).days
            if days < 0:
                raise ValueError("The end date can't be before the start date.")
            if days > 15:
                raise ValueError("A period can't be longer than 16 days here.")
        return self


class PeriodUpdate(ApiModel):
    start_date: date | None = None
    end_date: date | None = None
    flow: Flow | None = None
    symptoms: list[Symptom] | None = None
    note: Annotated[str, Field(max_length=1000)] | None = None


class PeriodOut(ApiModel):
    id: uuid.UUID
    start_date: date
    end_date: date | None
    flow: Flow | None
    symptoms: list[str]
    note: str | None


class PredictionOut(ApiModel):
    cycle_days: int
    period_days: int
    based_on_cycles: int
    last_start: date | None
    next_start: date | None
    days_until_next: int | None
    cycle_day: int | None
    on_period: bool
    fertile_start: date | None
    fertile_end: date | None
    late_by_days: int
    variation_days: int | None
    regularity: str | None


class PersonOut(ApiModel):
    id: uuid.UUID
    name: str
    relation: str | None
    is_self: bool
    cycle_days: int
    period_days: int
    prediction: PredictionOut
    periods: list[PeriodOut]


# ---------- gym ----------


class SetIn(ApiModel):
    exercise: Annotated[str, Field(min_length=1, max_length=80)]
    reps: Annotated[int, Field(ge=1, le=1000)] | None = None
    weight_kg: Annotated[Decimal, Field(ge=0, le=1000, decimal_places=2)] | None = None

    @field_validator("exercise")
    @classmethod
    def _tidy(cls, v: str) -> str:
        return " ".join(v.split())


class WorkoutCreate(ApiModel):
    log_date: date | None = None
    name: Annotated[str, Field(min_length=1, max_length=80)]
    duration_minutes: Annotated[int, Field(ge=1, le=600)] | None = None
    note: Annotated[str, Field(max_length=1000)] | None = None
    sets: Annotated[list[SetIn], Field(max_length=200)] = []


class WorkoutUpdate(ApiModel):
    log_date: date | None = None
    name: Annotated[str, Field(min_length=1, max_length=80)] | None = None
    duration_minutes: Annotated[int, Field(ge=1, le=600)] | None = None
    note: Annotated[str, Field(max_length=1000)] | None = None
    # When given, replaces all sets.
    sets: Annotated[list[SetIn], Field(max_length=200)] | None = None


class SetOut(ApiModel):
    id: uuid.UUID
    exercise: str
    position: int
    reps: int | None
    weight_kg: Decimal | None


class WorkoutOut(ApiModel):
    id: uuid.UUID
    log_date: date
    name: str
    duration_minutes: int | None
    note: str | None
    sets: list[SetOut]
    volume_kg: Decimal


class ExerciseStat(ApiModel):
    exercise: str
    times: int
    last_done: date
    best_weight_kg: Decimal | None
    best_reps: int | None


# ---------- weight and BMI ----------


class WeightSet(ApiModel):
    log_date: date | None = None
    weight_kg: Annotated[Decimal, Field(gt=0, lt=1000, decimal_places=2)]


class WeightOut(ApiModel):
    id: uuid.UUID
    log_date: date
    weight_kg: Decimal


class BmiOut(ApiModel):
    bmi: Decimal
    category: str
    asian_category: str
    healthy_min_kg: Decimal
    healthy_max_kg: Decimal
