"""Water, sleep and mood logs."""

import uuid
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.errors import AppError
from app.models import MoodLog, SleepLog, WaterLog
from app.schemas.health import (
    MoodCreate,
    MoodOut,
    MoodUpdate,
    SleepCreate,
    SleepOut,
    SleepUpdate,
    WaterCreate,
    WaterOut,
    WaterUpdate,
)
from app.services.common import ListParams, apply_range, get_owned, user_timezone
from app.timeutil import local_date, now_utc

# ---------- water ----------


def water_out(w: WaterLog) -> WaterOut:
    return WaterOut.model_validate(w)


def list_water(db: Session, user_id: uuid.UUID, params: ListParams) -> list[WaterOut]:
    stmt = select(WaterLog).where(WaterLog.user_id == user_id)
    stmt = apply_range(stmt, WaterLog.log_date, params).order_by(WaterLog.logged_at.desc())
    return [water_out(w) for w in db.scalars(stmt)]


def add_water(db: Session, user_id: uuid.UUID, data: WaterCreate) -> WaterOut:
    at = data.logged_at or now_utc()
    row = WaterLog(
        user_id=user_id,
        amount_ml=data.amount_ml,
        logged_at=at,
        log_date=local_date(at, user_timezone(db, user_id)),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return water_out(row)


def update_water(
    db: Session, user_id: uuid.UUID, item_id: uuid.UUID, data: WaterUpdate
) -> WaterOut:
    row = get_owned(db, WaterLog, user_id, item_id, "Water entry")
    row.amount_ml = data.amount_ml
    db.commit()
    return water_out(row)


def delete_water(db: Session, user_id: uuid.UUID, item_id: uuid.UUID) -> None:
    db.delete(get_owned(db, WaterLog, user_id, item_id, "Water entry"))
    db.commit()


# ---------- sleep ----------


def sleep_out(s: SleepLog) -> SleepOut:
    return SleepOut(
        id=s.id,
        log_date=s.log_date,
        bed_at=s.bed_at,
        wake_at=s.wake_at,
        duration_minutes=round((s.wake_at - s.bed_at).total_seconds() / 60),
        quality=s.quality,
    )


def _validate_sleep(s: SleepLog) -> None:
    if s.wake_at <= s.bed_at:
        msg = "Wake time must be after bedtime."
        raise AppError(422, "validation_error", msg, {"wake_at": msg})
    if s.wake_at - s.bed_at > timedelta(hours=24):
        msg = "A night of sleep can't be longer than 24 hours."
        raise AppError(422, "validation_error", msg, {"wake_at": msg})
    if s.wake_at > now_utc() + timedelta(minutes=5):
        msg = "Wake time can't be in the future."
        raise AppError(422, "validation_error", msg, {"wake_at": msg})


def list_sleep(db: Session, user_id: uuid.UUID, params: ListParams) -> list[SleepOut]:
    stmt = select(SleepLog).where(SleepLog.user_id == user_id)
    stmt = apply_range(stmt, SleepLog.log_date, params).order_by(SleepLog.wake_at.desc())
    return [sleep_out(s) for s in db.scalars(stmt)]


def add_sleep(db: Session, user_id: uuid.UUID, data: SleepCreate) -> SleepOut:
    row = SleepLog(user_id=user_id, bed_at=data.bed_at, wake_at=data.wake_at, quality=data.quality)
    _validate_sleep(row)
    # The record belongs to the date the user woke up, in their own time zone.
    row.log_date = local_date(row.wake_at, user_timezone(db, user_id))
    db.add(row)
    db.commit()
    db.refresh(row)
    return sleep_out(row)


def update_sleep(
    db: Session, user_id: uuid.UUID, item_id: uuid.UUID, data: SleepUpdate
) -> SleepOut:
    row = get_owned(db, SleepLog, user_id, item_id, "Sleep entry")
    fields = data.model_dump(exclude_unset=True)
    if "bed_at" in fields and data.bed_at is not None:
        row.bed_at = data.bed_at
    if "wake_at" in fields and data.wake_at is not None:
        row.wake_at = data.wake_at
    if "quality" in fields:
        row.quality = data.quality
    _validate_sleep(row)
    row.log_date = local_date(row.wake_at, user_timezone(db, user_id))
    db.commit()
    db.refresh(row)
    return sleep_out(row)


def delete_sleep(db: Session, user_id: uuid.UUID, item_id: uuid.UUID) -> None:
    db.delete(get_owned(db, SleepLog, user_id, item_id, "Sleep entry"))
    db.commit()


# ---------- mood ----------


def mood_out(m: MoodLog) -> MoodOut:
    return MoodOut.model_validate(m)


def list_mood(db: Session, user_id: uuid.UUID, params: ListParams) -> list[MoodOut]:
    stmt = select(MoodLog).where(MoodLog.user_id == user_id)
    stmt = apply_range(stmt, MoodLog.log_date, params).order_by(MoodLog.logged_at.desc())
    return [mood_out(m) for m in db.scalars(stmt)]


def add_mood(db: Session, user_id: uuid.UUID, data: MoodCreate) -> MoodOut:
    at = data.logged_at or now_utc()
    if at > now_utc() + timedelta(minutes=5):
        msg = "A check-in can't be in the future."
        raise AppError(422, "validation_error", msg, {"logged_at": msg})
    row = MoodLog(
        user_id=user_id,
        mood=data.mood,
        energy=data.energy,
        tags=list(dict.fromkeys(data.tags)),
        note=data.note or None,
        logged_at=at,
        log_date=local_date(at, user_timezone(db, user_id)),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return mood_out(row)


def update_mood(db: Session, user_id: uuid.UUID, item_id: uuid.UUID, data: MoodUpdate) -> MoodOut:
    row = get_owned(db, MoodLog, user_id, item_id, "Mood check-in")
    fields = data.model_dump(exclude_unset=True)
    if data.mood is not None:
        row.mood = data.mood
    if "energy" in fields:
        row.energy = data.energy
    if data.tags is not None:
        row.tags = list(dict.fromkeys(data.tags))
    if "note" in fields:
        row.note = data.note or None
    db.commit()
    db.refresh(row)
    return mood_out(row)


def delete_mood(db: Session, user_id: uuid.UUID, item_id: uuid.UUID) -> None:
    db.delete(get_owned(db, MoodLog, user_id, item_id, "Mood check-in"))
    db.commit()
