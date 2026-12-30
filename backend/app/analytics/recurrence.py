"""Next due date for repeating tasks. Pure functions."""

from datetime import date, timedelta

from app.timeutil import add_months


def next_due_date(
    repeat_type: str,
    due: date,
    repeat_days: list[int] | None = None,
    anchor_day: int | None = None,
) -> date | None:
    """The occurrence after `due`.

    - daily: the next day
    - weekly: the next chosen weekday (1 = Monday); the same weekday when none chosen
    - monthly: the same day next month, using the last day when it doesn't
      exist; `anchor_day` is the first occurrence's day so 31st stays 31st
    """
    if repeat_type == "daily":
        return due + timedelta(days=1)
    if repeat_type == "weekly":
        days = sorted(set(repeat_days or [])) or [due.isoweekday()]
        for step in range(1, 8):
            candidate = due + timedelta(days=step)
            if candidate.isoweekday() in days:
                return candidate
        return due + timedelta(days=7)
    if repeat_type == "monthly":
        return add_months(due, 1, anchor_day or due.day)
    return None
