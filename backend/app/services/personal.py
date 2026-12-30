"""Diary, cycle tracking, gym workouts, weight and BMI."""

import uuid
from collections import defaultdict
from datetime import date
from decimal import Decimal

from sqlalchemy import func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.analytics.body import Period, bmi, predict_cycle
from app.errors import AppError, not_found
from app.models import (
    CyclePerson,
    DiaryEntry,
    Habit,
    HabitLog,
    PeriodLog,
    WeightLog,
    Workout,
    WorkoutSet,
)
from app.schemas.personal import (
    BmiOut,
    DiaryCreate,
    DiaryOut,
    DiaryUpdate,
    ExerciseStat,
    PeriodCreate,
    PeriodOut,
    PeriodUpdate,
    PersonCreate,
    PersonOut,
    PersonUpdate,
    PredictionOut,
    SetIn,
    SetOut,
    WeightOut,
    WeightSet,
    WorkoutCreate,
    WorkoutOut,
    WorkoutUpdate,
)
from app.services.common import ListParams, apply_range, get_owned, user_timezone
from app.timeutil import today_in


def _no_future(d: date, today: date, field: str) -> None:
    if d > today:
        msg = "That date is in the future."
        raise AppError(422, "validation_error", msg, {field: msg})


# ---------- diary ----------


def list_diary(
    db: Session, user_id: uuid.UUID, params: ListParams, q: str | None
) -> list[DiaryOut]:
    stmt = select(DiaryEntry).where(DiaryEntry.user_id == user_id)
    if q:
        like = f"%{q.replace('%', '').replace('_', '')}%"
        stmt = stmt.where(or_(DiaryEntry.body.ilike(like), DiaryEntry.title.ilike(like)))
    stmt = apply_range(stmt, DiaryEntry.entry_date, params).order_by(
        DiaryEntry.entry_date.desc(), DiaryEntry.created_at.desc()
    )
    return [DiaryOut.model_validate(e) for e in db.scalars(stmt)]


def add_diary(db: Session, user_id: uuid.UUID, data: DiaryCreate) -> DiaryOut:
    today = today_in(user_timezone(db, user_id))
    entry_date = data.entry_date or today
    _no_future(entry_date, today, "entry_date")
    if not data.body.strip():
        raise AppError(422, "validation_error", "Write something first.", {"body": "Required"})
    e = DiaryEntry(
        user_id=user_id,
        entry_date=entry_date,
        title=(data.title or "").strip() or None,
        body=data.body,
    )
    db.add(e)
    db.commit()
    db.refresh(e)
    return DiaryOut.model_validate(e)


def update_diary(
    db: Session, user_id: uuid.UUID, item_id: uuid.UUID, data: DiaryUpdate
) -> DiaryOut:
    e = get_owned(db, DiaryEntry, user_id, item_id, "Diary entry")
    fields = data.model_dump(exclude_unset=True)
    if data.entry_date is not None:
        _no_future(data.entry_date, today_in(user_timezone(db, user_id)), "entry_date")
        e.entry_date = data.entry_date
    if "title" in fields:
        e.title = (data.title or "").strip() or None
    if data.body is not None:
        if not data.body.strip():
            raise AppError(422, "validation_error", "Write something first.", {"body": "Required"})
        e.body = data.body
    db.commit()
    db.refresh(e)
    return DiaryOut.model_validate(e)


def delete_diary(db: Session, user_id: uuid.UUID, item_id: uuid.UUID) -> None:
    db.delete(get_owned(db, DiaryEntry, user_id, item_id, "Diary entry"))
    db.commit()


# ---------- cycle ----------


def _person_out(p: CyclePerson, logs: list[PeriodLog], today: date) -> PersonOut:
    pred = predict_cycle(
        [Period(log.start_date, log.end_date) for log in logs], p.cycle_days, p.period_days, today
    )
    return PersonOut(
        id=p.id,
        name=p.name,
        relation=p.relation,
        is_self=p.is_self,
        cycle_days=p.cycle_days,
        period_days=p.period_days,
        prediction=PredictionOut(**pred.__dict__),
        periods=[
            PeriodOut.model_validate(x)
            for x in sorted(logs, key=lambda x: x.start_date, reverse=True)
        ],
    )


def list_people(db: Session, user_id: uuid.UUID) -> list[PersonOut]:
    today = today_in(user_timezone(db, user_id))
    people = list(
        db.scalars(
            select(CyclePerson)
            .where(CyclePerson.user_id == user_id)
            .order_by(CyclePerson.is_self.desc(), CyclePerson.created_at)
        )
    )
    logs: dict[uuid.UUID, list[PeriodLog]] = defaultdict(list)
    for log in db.scalars(
        select(PeriodLog).where(PeriodLog.user_id == user_id).order_by(PeriodLog.start_date)
    ):
        logs[log.person_id].append(log)
    return [_person_out(p, logs[p.id], today) for p in people]


def _get_person_out(db: Session, user_id: uuid.UUID, person_id: uuid.UUID) -> PersonOut:
    return next(p for p in list_people(db, user_id) if p.id == person_id)


def add_person(db: Session, user_id: uuid.UUID, data: PersonCreate) -> PersonOut:
    p = CyclePerson(
        user_id=user_id,
        name=data.name.strip(),
        relation=(data.relation or "").strip() or None,
        is_self=data.is_self,
        cycle_days=data.cycle_days,
        period_days=data.period_days,
    )
    db.add(p)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AppError(409, "conflict", "You're already tracking your own cycle.") from None
    return _get_person_out(db, user_id, p.id)


def update_person(
    db: Session, user_id: uuid.UUID, person_id: uuid.UUID, data: PersonUpdate
) -> PersonOut:
    p = get_owned(db, CyclePerson, user_id, person_id, "Person")
    fields = data.model_dump(exclude_unset=True)
    if data.name is not None:
        p.name = data.name.strip()
    if "relation" in fields:
        p.relation = (data.relation or "").strip() or None
    if data.cycle_days is not None:
        p.cycle_days = data.cycle_days
    if data.period_days is not None:
        p.period_days = data.period_days
    db.commit()
    return _get_person_out(db, user_id, person_id)


def delete_person(db: Session, user_id: uuid.UUID, person_id: uuid.UUID) -> None:
    db.delete(get_owned(db, CyclePerson, user_id, person_id, "Person"))
    db.commit()


def _check_period(log: PeriodLog, today: date) -> None:
    _no_future(log.start_date, today, "start_date")
    if log.end_date is not None:
        days = (log.end_date - log.start_date).days
        if days < 0 or days > 15:
            msg = "The end date must be 0 to 15 days after the start."
            raise AppError(422, "validation_error", msg, {"end_date": msg})


def add_period(
    db: Session, user_id: uuid.UUID, person_id: uuid.UUID, data: PeriodCreate
) -> PersonOut:
    person = get_owned(db, CyclePerson, user_id, person_id, "Person")
    log = PeriodLog(
        user_id=user_id,
        person_id=person.id,
        start_date=data.start_date,
        end_date=data.end_date,
        flow=data.flow,
        symptoms=list(dict.fromkeys(data.symptoms)),
        note=(data.note or "").strip() or None,
    )
    _check_period(log, today_in(user_timezone(db, user_id)))
    db.add(log)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        msg = "A period starting that day is already logged."
        raise AppError(409, "conflict", msg, {"start_date": msg}) from None
    return _get_person_out(db, user_id, person.id)


def update_period(
    db: Session, user_id: uuid.UUID, period_id: uuid.UUID, data: PeriodUpdate
) -> PersonOut:
    log = get_owned(db, PeriodLog, user_id, period_id, "Period")
    fields = data.model_dump(exclude_unset=True)
    if data.start_date is not None:
        log.start_date = data.start_date
    for key in ("end_date", "flow"):
        if key in fields:
            setattr(log, key, fields[key])
    if data.symptoms is not None:
        log.symptoms = list(dict.fromkeys(data.symptoms))
    if "note" in fields:
        log.note = (data.note or "").strip() or None
    _check_period(log, today_in(user_timezone(db, user_id)))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AppError(409, "conflict", "A period starting that day is already logged.") from None
    return _get_person_out(db, user_id, log.person_id)


def delete_period(db: Session, user_id: uuid.UUID, period_id: uuid.UUID) -> None:
    db.delete(get_owned(db, PeriodLog, user_id, period_id, "Period"))
    db.commit()


# ---------- gym ----------


def _workout_out(w: Workout, sets: list[WorkoutSet]) -> WorkoutOut:
    ordered = sorted(sets, key=lambda s: s.position)
    volume = sum(((s.weight_kg or Decimal(0)) * (s.reps or 0) for s in ordered), start=Decimal(0))
    return WorkoutOut(
        id=w.id,
        log_date=w.log_date,
        name=w.name,
        duration_minutes=w.duration_minutes,
        note=w.note,
        sets=[SetOut.model_validate(s) for s in ordered],
        volume_kg=volume.quantize(Decimal("0.01")),
    )


def _sets_for(
    db: Session, user_id: uuid.UUID, ids: list[uuid.UUID]
) -> dict[uuid.UUID, list[WorkoutSet]]:
    out: dict[uuid.UUID, list[WorkoutSet]] = defaultdict(list)
    if ids:
        for s in db.scalars(
            select(WorkoutSet).where(WorkoutSet.user_id == user_id, WorkoutSet.workout_id.in_(ids))
        ):
            out[s.workout_id].append(s)
    return out


def list_workouts(db: Session, user_id: uuid.UUID, params: ListParams) -> list[WorkoutOut]:
    stmt = select(Workout).where(Workout.user_id == user_id)
    stmt = apply_range(stmt, Workout.log_date, params).order_by(
        Workout.log_date.desc(), Workout.created_at.desc()
    )
    workouts = list(db.scalars(stmt))
    sets = _sets_for(db, user_id, [w.id for w in workouts])
    return [_workout_out(w, sets[w.id]) for w in workouts]


def _replace_sets(
    db: Session, user_id: uuid.UUID, workout_id: uuid.UUID, sets: list[SetIn]
) -> None:
    for old in db.scalars(
        select(WorkoutSet).where(WorkoutSet.user_id == user_id, WorkoutSet.workout_id == workout_id)
    ):
        db.delete(old)
    db.add_all(
        WorkoutSet(
            user_id=user_id,
            workout_id=workout_id,
            exercise=s.exercise,
            position=i,
            reps=s.reps,
            weight_kg=s.weight_kg,
        )
        for i, s in enumerate(sets)
    )


def _tick_gym_habit(db: Session, user_id: uuid.UUID, day: date) -> None:
    """Logging a workout also checks in an active habit called "Gym"."""
    habit = db.scalar(
        select(Habit).where(
            Habit.user_id == user_id,
            func.lower(Habit.name) == "gym",
            Habit.archived_at.is_(None),
            Habit.starts_on <= day,
        )
    )
    if habit is not None:
        stmt = insert(HabitLog).values(
            user_id=user_id, habit_id=habit.id, log_date=day, count=habit.target_count
        )
        db.execute(stmt.on_conflict_do_nothing(index_elements=["habit_id", "log_date"]))


def add_workout(db: Session, user_id: uuid.UUID, data: WorkoutCreate) -> WorkoutOut:
    today = today_in(user_timezone(db, user_id))
    day = data.log_date or today
    _no_future(day, today, "log_date")
    w = Workout(
        user_id=user_id,
        log_date=day,
        name=data.name.strip(),
        duration_minutes=data.duration_minutes,
        note=(data.note or "").strip() or None,
    )
    db.add(w)
    db.flush()
    _replace_sets(db, user_id, w.id, data.sets)
    _tick_gym_habit(db, user_id, day)
    db.commit()
    return _workout_out(w, _sets_for(db, user_id, [w.id])[w.id])


def update_workout(
    db: Session, user_id: uuid.UUID, workout_id: uuid.UUID, data: WorkoutUpdate
) -> WorkoutOut:
    w = get_owned(db, Workout, user_id, workout_id, "Workout")
    fields = data.model_dump(exclude_unset=True)
    if data.log_date is not None:
        _no_future(data.log_date, today_in(user_timezone(db, user_id)), "log_date")
        w.log_date = data.log_date
    if data.name is not None:
        w.name = data.name.strip()
    if "duration_minutes" in fields:
        w.duration_minutes = data.duration_minutes
    if "note" in fields:
        w.note = (data.note or "").strip() or None
    if data.sets is not None:
        _replace_sets(db, user_id, w.id, data.sets)
    db.commit()
    return _workout_out(w, _sets_for(db, user_id, [w.id])[w.id])


def delete_workout(db: Session, user_id: uuid.UUID, workout_id: uuid.UUID) -> None:
    db.delete(get_owned(db, Workout, user_id, workout_id, "Workout"))
    db.commit()


def exercise_stats(db: Session, user_id: uuid.UUID) -> list[ExerciseStat]:
    rows = db.execute(
        select(
            WorkoutSet.exercise,
            func.count(func.distinct(WorkoutSet.workout_id)),
            func.max(Workout.log_date),
            func.max(WorkoutSet.weight_kg),
            func.max(WorkoutSet.reps),
        )
        .join(Workout, (Workout.id == WorkoutSet.workout_id) & (Workout.user_id == user_id))
        .where(WorkoutSet.user_id == user_id)
        .group_by(WorkoutSet.exercise)
        .order_by(func.max(Workout.log_date).desc(), WorkoutSet.exercise)
    ).all()
    return [
        ExerciseStat(exercise=r[0], times=r[1], last_done=r[2], best_weight_kg=r[3], best_reps=r[4])
        for r in rows
    ]


# ---------- weight and BMI ----------


def list_weight(db: Session, user_id: uuid.UUID, params: ListParams) -> list[WeightOut]:
    stmt = select(WeightLog).where(WeightLog.user_id == user_id)
    stmt = apply_range(stmt, WeightLog.log_date, params).order_by(WeightLog.log_date.desc())
    return [WeightOut.model_validate(w) for w in db.scalars(stmt)]


def set_weight(db: Session, user_id: uuid.UUID, data: WeightSet) -> WeightOut:
    today = today_in(user_timezone(db, user_id))
    day = data.log_date or today
    _no_future(day, today, "log_date")
    stmt = insert(WeightLog).values(user_id=user_id, log_date=day, weight_kg=data.weight_kg)
    db.execute(
        stmt.on_conflict_do_update(
            index_elements=["user_id", "log_date"], set_={"weight_kg": stmt.excluded.weight_kg}
        )
    )
    db.commit()
    row = db.scalar(
        select(WeightLog).where(WeightLog.user_id == user_id, WeightLog.log_date == day)
    )
    if row is None:
        raise not_found("Weight entry")
    return WeightOut.model_validate(row)


def delete_weight(db: Session, user_id: uuid.UUID, item_id: uuid.UUID) -> None:
    db.delete(get_owned(db, WeightLog, user_id, item_id, "Weight entry"))
    db.commit()


def bmi_for(weight_kg: Decimal, height_cm: Decimal) -> BmiOut:
    b = bmi(weight_kg, height_cm)
    return BmiOut(
        bmi=b.value,
        category=b.category,
        asian_category=b.asian_category,
        healthy_min_kg=b.healthy_min_kg,
        healthy_max_kg=b.healthy_max_kg,
    )
