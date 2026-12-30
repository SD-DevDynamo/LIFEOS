import uuid
from datetime import date, timedelta
from typing import Annotated

from fastapi import APIRouter, Query

from app.deps import Auth, DbSession
from app.errors import AppError
from app.schemas.common import OkResponse
from app.schemas.habits import HabitCreate, HabitLogOut, HabitLogSet, HabitOut, HabitUpdate
from app.services import habits as svc

router = APIRouter(prefix="/api/habits", tags=["habits"])


@router.get("", response_model=list[HabitOut])
def list_habits(current: Auth, db: DbSession, include_archived: bool = False) -> list[HabitOut]:
    return svc.list_habits(db, current.id, include_archived)


@router.post("", response_model=HabitOut, status_code=201)
def create_habit(body: HabitCreate, current: Auth, db: DbSession) -> HabitOut:
    return svc.create_habit(db, current.id, body)


@router.get("/{habit_id}", response_model=HabitOut)
def get_habit(habit_id: uuid.UUID, current: Auth, db: DbSession) -> HabitOut:
    return svc.get_habit(db, current.id, habit_id)


@router.patch("/{habit_id}", response_model=HabitOut)
def update_habit(habit_id: uuid.UUID, body: HabitUpdate, current: Auth, db: DbSession) -> HabitOut:
    return svc.update_habit(db, current.id, habit_id, body)


@router.delete("/{habit_id}", response_model=OkResponse)
def delete_habit(habit_id: uuid.UUID, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_habit(db, current.id, habit_id)
    return OkResponse()


@router.get("/{habit_id}/logs", response_model=list[HabitLogOut])
def list_logs(
    habit_id: uuid.UUID,
    current: Auth,
    db: DbSession,
    date_from: Annotated[date, Query(alias="from")],
    date_to: Annotated[date, Query(alias="to")],
) -> list[HabitLogOut]:
    if date_from > date_to or date_to - date_from > timedelta(days=400):
        raise AppError(422, "validation_error", "Choose a range of up to 400 days.")
    return svc.list_logs(db, current.id, habit_id, date_from, date_to)


@router.put("/{habit_id}/logs/{log_date}", response_model=HabitLogOut)
def set_log(
    habit_id: uuid.UUID, log_date: date, body: HabitLogSet, current: Auth, db: DbSession
) -> HabitLogOut:
    return svc.set_log(db, current.id, habit_id, log_date, body)


@router.delete("/{habit_id}/logs/{log_date}", response_model=OkResponse)
def delete_log(habit_id: uuid.UUID, log_date: date, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_log(db, current.id, habit_id, log_date)
    return OkResponse()
