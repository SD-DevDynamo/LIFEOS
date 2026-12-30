"""Stress check-ins and reading progress."""

import uuid
from datetime import date

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.analytics import stress as scoring
from app.errors import AppError
from app.models.wellbeing import ReadingBookmark, ReadingProgress, StressCheckin
from app.schemas.wellbeing import (
    BookmarkCreate,
    BookmarkOut,
    ProgressOut,
    ReadingOut,
    StressCreate,
    StressForm,
    StressKind,
    StressOut,
    StressQuestion,
)
from app.services.common import ListParams, apply_range, get_owned, user_timezone
from app.timeutil import today_in

# ---------- stress ----------


def forms() -> list[StressForm]:
    return [
        StressForm(
            kind="daily",
            title="How was your day?",
            prompt="Thinking about today:",
            scale=scoring.DAILY_SCALE,
            questions=[StressQuestion(text=q.text) for q in scoring.DAILY_QUESTIONS],
            max_score=100,
        ),
        StressForm(
            kind="pss10",
            title="Monthly stress check (PSS-10)",
            prompt="In the last month, how often have you…",
            scale=scoring.PSS_SCALE,
            questions=[StressQuestion(text=q.text) for q in scoring.PSS_QUESTIONS],
            max_score=40,
        ),
    ]


def stress_out(s: StressCheckin) -> StressOut:
    return StressOut(
        id=s.id,
        kind=s.kind,
        log_date=s.log_date,
        answers=s.answers,
        score=s.score,
        max_score=100 if s.kind == "daily" else 40,
        level=s.level,
        note=s.note,
        tip=scoring.top_tip(s.answers) if s.kind == "daily" and s.level != "low" else None,
        created_at=s.created_at,
    )


def list_stress(
    db: Session, user_id: uuid.UUID, params: ListParams, kind: StressKind | None
) -> list[StressOut]:
    stmt = select(StressCheckin).where(StressCheckin.user_id == user_id)
    if kind:
        stmt = stmt.where(StressCheckin.kind == kind)
    stmt = apply_range(stmt, StressCheckin.log_date, params).order_by(
        StressCheckin.log_date.desc(), StressCheckin.created_at.desc()
    )
    return [stress_out(s) for s in db.scalars(stmt)]


def save_stress(db: Session, user_id: uuid.UUID, data: StressCreate) -> StressOut:
    today = today_in(user_timezone(db, user_id))
    log_date: date = data.log_date or today
    if log_date > today:
        msg = "You can't check in for a future day."
        raise AppError(422, "validation_error", msg, {"log_date": msg})
    value, level = scoring.score(data.kind, data.answers)
    # One check-in of each kind per day: answering again replaces it.
    stmt = insert(StressCheckin).values(
        user_id=user_id,
        kind=data.kind,
        log_date=log_date,
        answers=data.answers,
        score=value,
        level=level,
        note=(data.note or "").strip() or None,
    )
    row_id = db.execute(
        stmt.on_conflict_do_update(
            index_elements=["user_id", "kind", "log_date"],
            set_={
                "answers": stmt.excluded.answers,
                "score": stmt.excluded.score,
                "level": stmt.excluded.level,
                "note": stmt.excluded.note,
            },
        ).returning(StressCheckin.id)
    ).scalar_one()
    db.commit()
    row = db.get(StressCheckin, row_id)
    assert row is not None
    db.refresh(row)
    return stress_out(row)


def delete_stress(db: Session, user_id: uuid.UUID, item_id: uuid.UUID) -> None:
    db.delete(get_owned(db, StressCheckin, user_id, item_id, "Check-in"))
    db.commit()


def today_daily(db: Session, user_id: uuid.UUID, today: date) -> StressOut | None:
    row = db.scalar(
        select(StressCheckin).where(
            StressCheckin.user_id == user_id,
            StressCheckin.kind == "daily",
            StressCheckin.log_date == today,
        )
    )
    return stress_out(row) if row else None


# ---------- reading ----------


def reading(db: Session, user_id: uuid.UUID) -> ReadingOut:
    progress = db.scalars(
        select(ReadingProgress)
        .where(ReadingProgress.user_id == user_id)
        .order_by(ReadingProgress.updated_at.desc())
    )
    bookmarks = db.scalars(
        select(ReadingBookmark)
        .where(ReadingBookmark.user_id == user_id)
        .order_by(ReadingBookmark.created_at.desc())
        .limit(200)
    )
    return ReadingOut(
        progress=[ProgressOut.model_validate(p) for p in progress],
        bookmarks=[BookmarkOut.model_validate(b) for b in bookmarks],
    )


def set_progress(db: Session, user_id: uuid.UUID, book: str, position: str) -> ProgressOut:
    stmt = insert(ReadingProgress).values(user_id=user_id, book=book, position=position)
    db.execute(
        stmt.on_conflict_do_update(
            index_elements=["user_id", "book"], set_={"position": stmt.excluded.position}
        )
    )
    db.commit()
    row = db.get(ReadingProgress, (user_id, book))
    assert row is not None
    db.refresh(row)
    return ProgressOut.model_validate(row)


def add_bookmark(db: Session, user_id: uuid.UUID, book: str, data: BookmarkCreate) -> BookmarkOut:
    stmt = insert(ReadingBookmark).values(
        user_id=user_id,
        book=book,
        position=data.position,
        verse=data.verse,
        excerpt=(data.excerpt or "").strip()[:300] or None,
    )
    db.execute(stmt.on_conflict_do_nothing(index_elements=["user_id", "book", "position", "verse"]))
    db.commit()
    row = db.scalar(
        select(ReadingBookmark).where(
            ReadingBookmark.user_id == user_id,
            ReadingBookmark.book == book,
            ReadingBookmark.position == data.position,
            ReadingBookmark.verse == data.verse,
        )
    )
    assert row is not None
    return BookmarkOut.model_validate(row)


def delete_bookmark(db: Session, user_id: uuid.UUID, bookmark_id: uuid.UUID) -> None:
    db.delete(get_owned(db, ReadingBookmark, user_id, bookmark_id, "Bookmark"))
    db.commit()
