"""Habits and their daily check-ins."""

import uuid
from collections import defaultdict
from datetime import date

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.analytics.habits import habit_stats, schedule_of
from app.errors import AppError
from app.models import Habit, HabitLog
from app.schemas.habits import (
    HabitCreate,
    HabitLogOut,
    HabitLogSet,
    HabitOut,
    HabitStatsOut,
    HabitUpdate,
)
from app.services.common import get_owned, user_timezone
from app.timeutil import now_utc, today_in

DEFAULT_HABITS: tuple[tuple[str, str, int | None], ...] = (
    # (name, schedule_type, times_per_week)
    ("Gym", "times_per_week", 4),
    ("Yoga", "daily", None),
    ("Meditation", "daily", None),
)


def add_default_habits(db: Session, user_id: uuid.UUID, starts_on: date) -> None:
    """Gym, Yoga and Meditation for a new account. The caller commits."""
    db.add_all(
        Habit(
            user_id=user_id,
            name=name,
            colour="habits",
            schedule_type=schedule,
            times_per_week=per_week,
            starts_on=starts_on,
        )
        for name, schedule, per_week in DEFAULT_HABITS
    )


# Enough history for longest streaks without loading everything forever.
STATS_HISTORY_DAYS = 400


def _out(h: Habit, counts: dict[date, int], today: date) -> HabitOut:
    s = schedule_of(h.schedule_type, h.starts_on, h.target_count, h.weekdays, h.times_per_week)
    stats = habit_stats(s, counts, today)
    return HabitOut(
        id=h.id,
        name=h.name,
        icon=h.icon,
        colour=h.colour,
        schedule_type=h.schedule_type,
        weekdays=h.weekdays,
        times_per_week=h.times_per_week,
        target_count=h.target_count,
        unit=h.unit,
        starts_on=h.starts_on,
        archived_at=h.archived_at,
        today_count=counts.get(today, 0),
        stats=HabitStatsOut(**stats.__dict__),
    )


def _counts(db: Session, user_id: uuid.UUID, habit_ids: list[uuid.UUID], today: date):  # type: ignore[no-untyped-def]
    counts: dict[uuid.UUID, dict[date, int]] = defaultdict(dict)
    if not habit_ids:
        return counts
    since = date.fromordinal(today.toordinal() - STATS_HISTORY_DAYS)
    for log in db.scalars(
        select(HabitLog).where(
            HabitLog.user_id == user_id,
            HabitLog.habit_id.in_(habit_ids),
            HabitLog.log_date >= since,
            HabitLog.log_date <= today,
        )
    ):
        counts[log.habit_id][log.log_date] = log.count
    return counts


def list_habits(db: Session, user_id: uuid.UUID, include_archived: bool = False) -> list[HabitOut]:
    today = today_in(user_timezone(db, user_id))
    stmt = select(Habit).where(Habit.user_id == user_id)
    if not include_archived:
        stmt = stmt.where(Habit.archived_at.is_(None))
    habits = list(
        db.scalars(stmt.order_by(Habit.archived_at.asc().nulls_first(), Habit.created_at))
    )
    counts = _counts(db, user_id, [h.id for h in habits], today)
    return [_out(h, counts.get(h.id, {}), today) for h in habits]


def get_habit(db: Session, user_id: uuid.UUID, habit_id: uuid.UUID) -> HabitOut:
    h = get_owned(db, Habit, user_id, habit_id, "Habit")
    today = today_in(user_timezone(db, user_id))
    return _out(h, _counts(db, user_id, [h.id], today).get(h.id, {}), today)


def _check_schedule(h: Habit) -> None:
    if h.schedule_type == "weekdays":
        if not h.weekdays:
            msg = "Pick at least one day."
            raise AppError(422, "validation_error", msg, {"weekdays": msg})
        h.weekdays = sorted(set(h.weekdays))
    else:
        h.weekdays = None
    if h.schedule_type == "times_per_week":
        if h.times_per_week is None:
            msg = "Choose how many times per week."
            raise AppError(422, "validation_error", msg, {"times_per_week": msg})
    else:
        h.times_per_week = None


def create_habit(db: Session, user_id: uuid.UUID, data: HabitCreate) -> HabitOut:
    today = today_in(user_timezone(db, user_id))
    h = Habit(
        user_id=user_id,
        name=data.name.strip(),
        icon=data.icon,
        colour=data.colour,
        schedule_type=data.schedule_type,
        weekdays=data.weekdays,
        times_per_week=data.times_per_week,
        target_count=data.target_count,
        unit=(data.unit or "").strip() or None,
        starts_on=data.starts_on or today,
    )
    _check_schedule(h)
    db.add(h)
    db.commit()
    db.refresh(h)
    return _out(h, {}, today)


def update_habit(
    db: Session, user_id: uuid.UUID, habit_id: uuid.UUID, data: HabitUpdate
) -> HabitOut:
    h = get_owned(db, Habit, user_id, habit_id, "Habit")
    fields = data.model_dump(exclude_unset=True)
    for key in ("name", "schedule_type", "target_count"):
        if fields.get(key) is not None:
            setattr(h, key, fields[key])
    for key in ("icon", "colour", "weekdays", "times_per_week"):
        if key in fields:
            setattr(h, key, fields[key])
    if "unit" in fields:
        h.unit = (fields["unit"] or "").strip() or None
    if fields.get("archived") is not None:
        h.archived_at = (h.archived_at or now_utc()) if fields["archived"] else None
    _check_schedule(h)
    db.commit()
    return get_habit(db, user_id, habit_id)


def delete_habit(db: Session, user_id: uuid.UUID, habit_id: uuid.UUID) -> None:
    db.delete(get_owned(db, Habit, user_id, habit_id, "Habit"))
    db.commit()


def _check_log_date(db: Session, user_id: uuid.UUID, h: Habit, log_date: date) -> None:
    today = today_in(user_timezone(db, user_id))
    if log_date > today:
        msg = "You can't check in for a future day."
        raise AppError(422, "validation_error", msg, {"log_date": msg})
    if log_date < h.starts_on:
        msg = "That day is before this habit started."
        raise AppError(422, "validation_error", msg, {"log_date": msg})


def set_log(
    db: Session, user_id: uuid.UUID, habit_id: uuid.UUID, log_date: date, data: HabitLogSet
) -> HabitLogOut:
    h = get_owned(db, Habit, user_id, habit_id, "Habit")
    _check_log_date(db, user_id, h, log_date)
    stmt = insert(HabitLog).values(
        user_id=user_id, habit_id=h.id, log_date=log_date, count=data.count
    )
    db.execute(
        stmt.on_conflict_do_update(
            index_elements=["habit_id", "log_date"], set_={"count": stmt.excluded.count}
        )
    )
    db.commit()
    return HabitLogOut(habit_id=h.id, log_date=log_date, count=data.count)


def delete_log(db: Session, user_id: uuid.UUID, habit_id: uuid.UUID, log_date: date) -> None:
    h = get_owned(db, Habit, user_id, habit_id, "Habit")
    log = db.scalar(
        select(HabitLog).where(
            HabitLog.user_id == user_id, HabitLog.habit_id == h.id, HabitLog.log_date == log_date
        )
    )
    if log is not None:
        db.delete(log)
        db.commit()


def list_logs(
    db: Session, user_id: uuid.UUID, habit_id: uuid.UUID, date_from: date, date_to: date
) -> list[HabitLogOut]:
    h = get_owned(db, Habit, user_id, habit_id, "Habit")
    rows = db.scalars(
        select(HabitLog)
        .where(
            HabitLog.user_id == user_id,
            HabitLog.habit_id == h.id,
            HabitLog.log_date >= date_from,
            HabitLog.log_date <= date_to,
        )
        .order_by(HabitLog.log_date)
    )
    return [HabitLogOut(habit_id=r.habit_id, log_date=r.log_date, count=r.count) for r in rows]
