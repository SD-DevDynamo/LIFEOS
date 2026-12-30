import uuid
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import Field, model_validator

from app.schemas.common import ApiModel

ScheduleType = Literal["daily", "weekdays", "times_per_week"]
Weekday = Annotated[int, Field(ge=1, le=7)]
Name = Annotated[str, Field(min_length=1, max_length=100)]
Colour = Annotated[str, Field(pattern=r"^(health|money|tasks|study|habits|mood|goals)$")]
Icon = Annotated[str, Field(max_length=40)]


class HabitCreate(ApiModel):
    name: Name
    icon: Icon | None = None
    colour: Colour | None = None
    schedule_type: ScheduleType = "daily"
    weekdays: list[Weekday] | None = None
    times_per_week: Annotated[int, Field(ge=1, le=7)] | None = None
    target_count: Annotated[int, Field(ge=1, le=10000)] = 1
    unit: Annotated[str, Field(max_length=30)] | None = None
    starts_on: date | None = None

    @model_validator(mode="after")
    def _schedule(self) -> "HabitCreate":
        if self.schedule_type == "weekdays" and not self.weekdays:
            raise ValueError("Pick at least one day.")
        if self.schedule_type == "times_per_week" and self.times_per_week is None:
            raise ValueError("Choose how many times per week.")
        return self


class HabitUpdate(ApiModel):
    name: Name | None = None
    icon: Icon | None = None
    colour: Colour | None = None
    schedule_type: ScheduleType | None = None
    weekdays: list[Weekday] | None = None
    times_per_week: Annotated[int, Field(ge=1, le=7)] | None = None
    target_count: Annotated[int, Field(ge=1, le=10000)] | None = None
    unit: Annotated[str, Field(max_length=30)] | None = None
    archived: bool | None = None


class HabitStatsOut(ApiModel):
    current_streak: int
    longest_streak: int
    streak_unit: Literal["day", "week"]
    completion_rate_30d: float | None
    done_today: bool
    due_today: bool
    week_done: int | None


class HabitOut(ApiModel):
    id: uuid.UUID
    name: str
    icon: str | None
    colour: str | None
    schedule_type: ScheduleType
    weekdays: list[int] | None
    times_per_week: int | None
    target_count: int
    unit: str | None
    starts_on: date
    archived_at: datetime | None
    today_count: int
    stats: HabitStatsOut


class HabitLogSet(ApiModel):
    count: Annotated[int, Field(ge=1, le=10000)] = 1


class HabitLogOut(ApiModel):
    habit_id: uuid.UUID
    log_date: date
    count: int
