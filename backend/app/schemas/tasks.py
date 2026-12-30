import uuid
from datetime import date, datetime, time
from typing import Annotated, Literal

from pydantic import Field, field_validator, model_validator

from app.schemas.common import ApiModel

Priority = Literal["low", "medium", "high"]
RepeatType = Literal["none", "daily", "weekly", "monthly"]
TaskView = Literal["today", "upcoming", "overdue", "completed"]
Weekday = Annotated[int, Field(ge=1, le=7)]
Title = Annotated[str, Field(min_length=1, max_length=300)]
Notes = Annotated[str, Field(max_length=5000)]


def clean_tags(tags: list[str] | None) -> list[str] | None:
    if tags is None:
        return None
    out: list[str] = []
    for t in tags:
        t = t.strip().lower()[:30]
        if t and t not in out:
            out.append(t)
    return out[:10]


class TaskCreate(ApiModel):
    title: Title
    notes: Notes | None = None
    due_date: date | None = None
    due_time: time | None = None
    priority: Priority = "medium"
    tags: list[str] = []
    repeat_type: RepeatType = "none"
    repeat_days: list[Weekday] | None = None
    parent_task_id: uuid.UUID | None = None

    _tags = field_validator("tags")(clean_tags)

    @model_validator(mode="after")
    def _rules(self) -> "TaskCreate":
        if self.due_time is not None and self.due_date is None:
            raise ValueError("Pick a date before choosing a time.")
        if self.repeat_type != "none" and self.due_date is None:
            raise ValueError("A repeating task needs a start date.")
        if self.parent_task_id is not None and self.repeat_type != "none":
            raise ValueError("Subtasks can't repeat.")
        return self


class TaskUpdate(ApiModel):
    title: Title | None = None
    notes: Notes | None = None
    due_date: date | None = None
    due_time: time | None = None
    priority: Priority | None = None
    tags: list[str] | None = None
    repeat_type: RepeatType | None = None
    repeat_days: list[Weekday] | None = None
    completed: bool | None = None

    _tags = field_validator("tags")(clean_tags)


class SubtaskOut(ApiModel):
    id: uuid.UUID
    title: str
    completed_at: datetime | None


class TaskOut(ApiModel):
    id: uuid.UUID
    parent_task_id: uuid.UUID | None
    title: str
    notes: str | None
    due_date: date | None
    due_time: time | None
    priority: Priority
    tags: list[str]
    repeat_type: RepeatType
    repeat_days: list[int] | None
    completed_at: datetime | None
    created_at: datetime
    subtasks: list[SubtaskOut] = []


class CompleteResult(ApiModel):
    task: TaskOut
    next_task: TaskOut | None = None
