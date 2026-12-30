"""Habit streaks and completion rates. Pure functions, no database.

Rules (from the spec):
- Unscheduled days never break a streak.
- Today does not count as missed until the day ends.
- "X times per week" habits count their streak in weeks (Monday to Sunday);
  the current week can't break the streak until it ends.
"""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import date, timedelta

from app.timeutil import week_start


@dataclass(frozen=True)
class Schedule:
    schedule_type: str  # daily | weekdays | times_per_week
    starts_on: date
    target_count: int = 1
    weekdays: tuple[int, ...] = ()  # ISO weekdays, 1 = Monday
    times_per_week: int | None = None


@dataclass(frozen=True)
class HabitStats:
    current_streak: int
    longest_streak: int
    streak_unit: str  # "day" | "week"
    completion_rate_30d: float | None  # 0..1, None when nothing was scheduled yet
    done_today: bool
    due_today: bool
    week_done: int | None  # times_per_week: days done this week so far


def is_scheduled(s: Schedule, d: date) -> bool:
    if d < s.starts_on:
        return False
    if s.schedule_type == "weekdays":
        return d.isoweekday() in s.weekdays
    return True  # daily, and any day can count for times_per_week


def done_days(s: Schedule, counts: Mapping[date, int]) -> set[date]:
    return {d for d, c in counts.items() if c >= s.target_count and d >= s.starts_on}


def _day_streaks(s: Schedule, done: set[date], today: date) -> tuple[int, int]:
    """(current, longest) counting only scheduled days up to today."""
    longest = run = 0
    d = s.starts_on
    while d <= today:
        if is_scheduled(s, d):
            if d in done:
                run += 1
                longest = max(longest, run)
            elif d < today:
                run = 0
            # Today not yet done: neither counts nor breaks the streak.
        d += timedelta(days=1)
    return run, longest


def _week_streaks(s: Schedule, done: set[date], today: date) -> tuple[int, int]:
    target = s.times_per_week or 1
    current_week = week_start(today)
    longest = run = 0
    w = week_start(s.starts_on)
    while w <= current_week:
        hits = sum(1 for i in range(7) if (w + timedelta(days=i)) in done)
        if hits >= target:
            run += 1
            longest = max(longest, run)
        elif w < current_week:
            run = 0
        w += timedelta(days=7)
    return run, longest


def completion_rate(s: Schedule, done: set[date], today: date, days: int = 30) -> float | None:
    """Share of scheduled days completed in the last `days` days (today included
    only if already done). For times-per-week habits: days done / days expected."""
    window_start = max(today - timedelta(days=days - 1), s.starts_on)
    if window_start > today:
        return None
    window = [window_start + timedelta(days=i) for i in range((today - window_start).days + 1)]
    if today not in done:
        window = window[:-1]

    if s.schedule_type == "times_per_week":
        if not window:
            return None
        expected = (s.times_per_week or 1) * len(window) / 7
        hits = sum(1 for d in window if d in done)
        return min(1.0, hits / expected) if expected > 0 else None

    scheduled = [d for d in window if is_scheduled(s, d)]
    if not scheduled:
        return None
    return sum(1 for d in scheduled if d in done) / len(scheduled)


def habit_stats(s: Schedule, counts: Mapping[date, int], today: date) -> HabitStats:
    done = done_days(s, counts)
    if s.schedule_type == "times_per_week":
        current, longest = _week_streaks(s, done, today)
        unit = "week"
        ws = week_start(today)
        hits = sum(1 for i in range(7) if (ws + timedelta(days=i)) in done)
        week_done: int | None = hits
        due = today >= s.starts_on and hits < (s.times_per_week or 1)
    else:
        current, longest = _day_streaks(s, done, today)
        unit = "day"
        week_done = None
        due = is_scheduled(s, today)
    return HabitStats(
        current_streak=current,
        longest_streak=longest,
        streak_unit=unit,
        completion_rate_30d=completion_rate(s, done, today),
        done_today=today in done,
        due_today=due,
        week_done=week_done,
    )


def schedule_of(
    schedule_type: str,
    starts_on: date,
    target_count: int,
    weekdays: Iterable[int] | None,
    times_per_week: int | None,
) -> Schedule:
    return Schedule(
        schedule_type=schedule_type,
        starts_on=starts_on,
        target_count=target_count,
        weekdays=tuple(sorted(set(weekdays or ()))),
        times_per_week=times_per_week,
    )
