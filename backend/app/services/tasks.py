"""To-dos, subtasks and repeating tasks."""

import uuid
from collections import defaultdict
from datetime import date

from sqlalchemy import and_, case, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, aliased

from app.analytics.recurrence import next_due_date
from app.errors import AppError, not_found
from app.models import Task
from app.schemas.tasks import CompleteResult, SubtaskOut, TaskCreate, TaskOut, TaskUpdate, TaskView
from app.services.common import get_owned, user_timezone
from app.timeutil import now_utc, today_in


def _out(t: Task, subtasks: list[Task] | None = None) -> TaskOut:
    out = TaskOut.model_validate(t)
    out.subtasks = [SubtaskOut.model_validate(s) for s in (subtasks or [])]
    return out


def _with_subtasks(db: Session, user_id: uuid.UUID, tasks: list[Task]) -> list[TaskOut]:
    if not tasks:
        return []
    children: dict[uuid.UUID, list[Task]] = defaultdict(list)
    for s in db.scalars(
        select(Task)
        .where(Task.user_id == user_id, Task.parent_task_id.in_([t.id for t in tasks]))
        .order_by(Task.created_at)
    ):
        assert s.parent_task_id is not None
        children[s.parent_task_id].append(s)
    return [_out(t, children.get(t.id)) for t in tasks]


def get_task(db: Session, user_id: uuid.UUID, task_id: uuid.UUID) -> TaskOut:
    t = get_owned(db, Task, user_id, task_id, "Task")
    return _with_subtasks(db, user_id, [t])[0]


def list_tasks(
    db: Session, user_id: uuid.UUID, view: TaskView, limit: int, offset: int
) -> list[TaskOut]:
    today = today_in(user_timezone(db, user_id))
    stmt = select(Task).where(Task.user_id == user_id, Task.parent_task_id.is_(None))
    open_ = Task.completed_at.is_(None)
    priority_rank = case({"high": 0, "medium": 1}, value=Task.priority, else_=2)
    if view == "today":
        stmt = stmt.where(open_, Task.due_date == today).order_by(
            Task.due_time.asc().nulls_last(), priority_rank, Task.created_at
        )
    elif view == "overdue":
        stmt = stmt.where(open_, Task.due_date < today).order_by(
            Task.due_date, priority_rank, Task.created_at
        )
    elif view == "upcoming":
        stmt = stmt.where(open_, or_(Task.due_date > today, Task.due_date.is_(None))).order_by(
            Task.due_date.asc().nulls_last(), Task.due_time.asc().nulls_last(), priority_rank
        )
    else:
        stmt = stmt.where(Task.completed_at.is_not(None)).order_by(Task.completed_at.desc())
    return _with_subtasks(db, user_id, list(db.scalars(stmt.limit(limit).offset(offset))))


def _weekly_days(repeat_type: str, days: list[int] | None, due: date | None) -> list[int] | None:
    if repeat_type != "weekly":
        return None
    chosen = sorted(set(days or []))
    if not chosen and due is not None:
        chosen = [due.isoweekday()]
    return chosen or None


def create_task(db: Session, user_id: uuid.UUID, data: TaskCreate) -> TaskOut:
    if data.parent_task_id is not None:
        parent = db.get(Task, data.parent_task_id)
        if parent is None or parent.user_id != user_id:
            raise not_found("Parent task")
        if parent.parent_task_id is not None:
            msg = "Subtasks can't have their own subtasks."
            raise AppError(422, "validation_error", msg, {"parent_task_id": msg})
    t = Task(
        user_id=user_id,
        parent_task_id=data.parent_task_id,
        title=data.title.strip(),
        notes=data.notes or None,
        due_date=data.due_date,
        due_time=data.due_time,
        priority=data.priority,
        tags=data.tags,
        repeat_type=data.repeat_type,
        repeat_days=_weekly_days(data.repeat_type, data.repeat_days, data.due_date),
    )
    db.add(t)
    db.commit()
    db.refresh(t)
    return _out(t)


def update_task(db: Session, user_id: uuid.UUID, task_id: uuid.UUID, data: TaskUpdate) -> TaskOut:
    t = get_owned(db, Task, user_id, task_id, "Task")
    fields = data.model_dump(exclude_unset=True)
    for key in ("title", "priority", "tags", "repeat_type"):
        if fields.get(key) is not None:
            setattr(t, key, fields[key].strip() if key == "title" else fields[key])
    for key in ("notes", "due_date", "due_time"):
        if key in fields:
            setattr(t, key, fields[key] or None)
    if "repeat_days" in fields or "repeat_type" in fields:
        t.repeat_days = _weekly_days(
            t.repeat_type, fields.get("repeat_days", t.repeat_days), t.due_date
        )
    if t.due_time is not None and t.due_date is None:
        msg = "Pick a date before choosing a time."
        raise AppError(422, "validation_error", msg, {"due_time": msg})
    if t.repeat_type != "none" and (t.due_date is None or t.parent_task_id is not None):
        msg = "A repeating task needs a start date."
        raise AppError(422, "validation_error", msg, {"repeat_type": msg})
    if "completed" in fields and fields["completed"] is not None:
        if fields["completed"]:
            db.commit()
            return complete_task(db, user_id, task_id).task
        t.completed_at = None
    db.commit()
    return get_task(db, user_id, task_id)


def delete_task(db: Session, user_id: uuid.UUID, task_id: uuid.UUID) -> None:
    db.delete(get_owned(db, Task, user_id, task_id, "Task"))
    db.commit()


def _anchor_day(db: Session, t: Task) -> int | None:
    """Day of month of the first occurrence in this repeating chain."""
    chain = (
        select(Task.id, Task.previous_task_id, Task.due_date)
        .where(Task.id == t.id)
        .cte("chain", recursive=True)
    )
    prev = aliased(Task)
    chain = chain.union_all(
        select(prev.id, prev.previous_task_id, prev.due_date).where(
            and_(prev.id == chain.c.previous_task_id, prev.user_id == t.user_id)
        )
    )
    first = db.execute(
        select(chain.c.due_date).where(chain.c.previous_task_id.is_(None)).limit(1)
    ).scalar()
    return first.day if first else (t.due_date.day if t.due_date else None)


def complete_task(db: Session, user_id: uuid.UUID, task_id: uuid.UUID) -> CompleteResult:
    t = get_owned(db, Task, user_id, task_id, "Task")
    if t.completed_at is None:
        t.completed_at = now_utc()

    next_out: TaskOut | None = None
    if t.repeat_type != "none" and t.due_date is not None and t.parent_task_id is None:
        due = next_due_date(t.repeat_type, t.due_date, t.repeat_days, _anchor_day(db, t))
        # previous_task_id is UNIQUE: the next copy is created exactly once,
        # even if "complete" is pressed twice at the same moment.
        new_id = db.execute(
            insert(Task)
            .values(
                user_id=user_id,
                previous_task_id=t.id,
                title=t.title,
                notes=t.notes,
                due_date=due,
                due_time=t.due_time,
                priority=t.priority,
                tags=t.tags,
                repeat_type=t.repeat_type,
                repeat_days=t.repeat_days,
            )
            .on_conflict_do_nothing(index_elements=["previous_task_id"])
            .returning(Task.id)
        ).scalar()
        if new_id is not None:
            for s in db.scalars(
                select(Task).where(Task.user_id == user_id, Task.parent_task_id == t.id)
            ):
                db.add(Task(user_id=user_id, parent_task_id=new_id, title=s.title))
            db.flush()
            next_out = get_task(db, user_id, new_id)
    db.commit()
    return CompleteResult(task=get_task(db, user_id, t.id), next_task=next_out)
