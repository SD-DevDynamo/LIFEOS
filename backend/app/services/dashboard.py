"""Today at a glance."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import MoodLog, Profile, SleepLog, Task, WaterLog
from app.schemas.dashboard import DashboardOut, MoodToday, TasksToday, WaterToday
from app.services import habits as habit_svc
from app.services import health as health_svc
from app.services import tasks as task_svc
from app.services import wellbeing as wellbeing_svc
from app.services.profile import get_profile
from app.timeutil import today_in


def dashboard(db: Session, user_id: uuid.UUID) -> DashboardOut:
    profile: Profile = get_profile(db, user_id)
    today = today_in(profile.timezone)

    water_total = db.scalar(
        select(func.coalesce(func.sum(WaterLog.amount_ml), 0)).where(
            WaterLog.user_id == user_id, WaterLog.log_date == today
        )
    )
    last_water = db.scalar(
        select(WaterLog)
        .where(WaterLog.user_id == user_id, WaterLog.log_date == today)
        .order_by(WaterLog.logged_at.desc())
        .limit(1)
    )

    sleep = db.scalar(
        select(SleepLog)
        .where(SleepLog.user_id == user_id, SleepLog.log_date == today)
        .order_by(SleepLog.wake_at.desc())
        .limit(1)
    )

    moods = list(
        db.scalars(
            select(MoodLog)
            .where(MoodLog.user_id == user_id, MoodLog.log_date == today)
            .order_by(MoodLog.logged_at.desc())
        )
    )
    mood = (
        MoodToday(
            average=round(sum(m.mood for m in moods) / len(moods), 2),
            count=len(moods),
            latest=health_svc.mood_out(moods[0]),
        )
        if moods
        else None
    )

    overdue = db.scalar(
        select(func.count())
        .select_from(Task)
        .where(
            Task.user_id == user_id,
            Task.parent_task_id.is_(None),
            Task.completed_at.is_(None),
            Task.due_date < today,
        )
    )

    return DashboardOut(
        date=today,
        timezone=profile.timezone,
        water=WaterToday(
            total_ml=int(water_total or 0),
            target_ml=profile.water_target_ml,
            last_entry=health_svc.water_out(last_water) if last_water else None,
        ),
        sleep=health_svc.sleep_out(sleep) if sleep else None,
        sleep_target_minutes=profile.sleep_target_minutes,
        mood=mood,
        habits=habit_svc.list_habits(db, user_id),
        tasks=TasksToday(
            due_today=task_svc.list_tasks(db, user_id, "today", limit=50, offset=0),
            overdue_count=int(overdue or 0),
        ),
        stress=wellbeing_svc.today_daily(db, user_id, today),
    )
