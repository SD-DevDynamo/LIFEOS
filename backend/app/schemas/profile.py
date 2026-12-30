import uuid
from decimal import Decimal
from typing import Annotated, Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError, available_timezones

from pydantic import Field, field_validator

from app.models.profile import ALL_MODULES
from app.schemas.common import ApiModel, ShortText

Module = Literal[
    "health",
    "money",
    "tasks",
    "study",
    "habits",
    "mood",
    "goals",
    "gym",
    "cycle",
    "diary",
    "library",
]
Gender = Literal["male", "female"]
Age = Annotated[int, Field(ge=10, le=110)]
HeightCm = Annotated[Decimal, Field(ge=50, le=272, max_digits=4, decimal_places=1)]
Theme = Literal["light", "dark", "system"]


def check_timezone(value: str) -> str:
    if value not in available_timezones():
        raise ValueError("Choose a time zone from the list.")
    try:
        ZoneInfo(value)
    except ZoneInfoNotFoundError as exc:
        raise ValueError("Choose a time zone from the list.") from exc
    return value


def check_modules(value: list[str]) -> list[str]:
    # Keep the canonical order and drop duplicates.
    return [m for m in ALL_MODULES if m in set(value)]


class Targets(ApiModel):
    sleep_minutes: int
    water_ml: int
    exercise_minutes: int
    study_minutes: int


class ProfileOut(ApiModel):
    name: str
    timezone: str
    currency: str
    theme: Theme
    enabled_modules: list[Module]
    show_weight: bool
    targets: Targets
    onboarded: bool
    gender: Gender | None
    age: int | None
    height_cm: Decimal | None


class UserOut(ApiModel):
    id: uuid.UUID
    email: str


class MeResponse(ApiModel):
    user: UserOut
    profile: ProfileOut


class TargetsUpdate(ApiModel):
    sleep_minutes: Annotated[int, Field(ge=60, le=960)] | None = None
    water_ml: Annotated[int, Field(ge=250, le=10000)] | None = None
    exercise_minutes: Annotated[int, Field(ge=5, le=600)] | None = None
    study_minutes: Annotated[int, Field(ge=5, le=960)] | None = None


class ProfileUpdate(ApiModel):
    name: ShortText | None = None
    timezone: str | None = None
    currency: Annotated[str, Field(pattern=r"^[A-Z]{3}$")] | None = None
    theme: Theme | None = None
    enabled_modules: list[Module] | None = None
    show_weight: bool | None = None
    targets: TargetsUpdate | None = None
    onboarded: Literal[True] | None = None
    gender: Gender | None = None
    age: Age | None = None
    height_cm: HeightCm | None = None

    @field_validator("timezone")
    @classmethod
    def _tz(cls, v: str | None) -> str | None:
        return None if v is None else check_timezone(v)

    @field_validator("enabled_modules")
    @classmethod
    def _modules(cls, v: list[str] | None) -> list[str] | None:
        return None if v is None else check_modules(v)
