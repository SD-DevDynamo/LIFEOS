"""Helpers shared by the data services."""

import uuid
from dataclasses import dataclass
from datetime import date
from typing import Any

from sqlalchemy import Select
from sqlalchemy.orm import Session

from app.errors import AppError, not_found
from app.models import Profile


@dataclass(frozen=True)
class ListParams:
    date_from: date | None = None
    date_to: date | None = None
    limit: int = 100
    offset: int = 0


def user_timezone(db: Session, user_id: uuid.UUID) -> str:
    profile = db.get(Profile, user_id)
    return profile.timezone if profile else "Asia/Kolkata"


def get_owned[T](
    db: Session, model: type[T], user_id: uuid.UUID, item_id: uuid.UUID, what: str
) -> T:
    """Fetch a row by id that belongs to this user, or 404 (never 403)."""
    row = db.get(model, item_id)
    if row is None or getattr(row, "user_id", None) != user_id:
        raise not_found(what)
    return row


def apply_range(stmt: Select[Any], column: Any, params: ListParams) -> Select[Any]:
    if params.date_from and params.date_to and params.date_from > params.date_to:
        raise AppError(422, "validation_error", "'from' must be on or before 'to'.")
    if params.date_from:
        stmt = stmt.where(column >= params.date_from)
    if params.date_to:
        stmt = stmt.where(column <= params.date_to)
    return stmt.limit(params.limit).offset(params.offset)
