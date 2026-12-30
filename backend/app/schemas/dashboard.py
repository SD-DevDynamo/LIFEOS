from datetime import date

from app.schemas.common import ApiModel
from app.schemas.habits import HabitOut
from app.schemas.health import MoodOut, SleepOut, WaterOut
from app.schemas.tasks import TaskOut
from app.schemas.wellbeing import StressOut


class WaterToday(ApiModel):
    total_ml: int
    target_ml: int
    last_entry: WaterOut | None


class MoodToday(ApiModel):
    average: float
    count: int
    latest: MoodOut


class TasksToday(ApiModel):
    due_today: list[TaskOut]
    overdue_count: int


class DashboardOut(ApiModel):
    date: date
    timezone: str
    water: WaterToday
    sleep: SleepOut | None
    sleep_target_minutes: int
    mood: MoodToday | None
    habits: list[HabitOut]
    tasks: TasksToday
    stress: StressOut | None
