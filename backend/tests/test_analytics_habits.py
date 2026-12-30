from datetime import date, timedelta

from app.analytics.habits import habit_stats, schedule_of
from app.analytics.recurrence import next_due_date
from app.timeutil import add_months

MON = date(2026, 12, 7)  # a Monday


def days(start: date, n: int) -> list[date]:
    return [start + timedelta(days=i) for i in range(n)]


# ---------- daily ----------


def test_daily_streak_counts_consecutive_days():
    s = schedule_of("daily", MON, 1, None, None)
    counts = {d: 1 for d in days(MON, 5)}  # Mon..Fri
    stats = habit_stats(s, counts, today=MON + timedelta(days=4))
    assert stats.current_streak == 5
    assert stats.longest_streak == 5
    assert stats.done_today
    assert stats.completion_rate_30d == 1.0


def test_today_not_missed_until_day_ends():
    s = schedule_of("daily", MON, 1, None, None)
    counts = {d: 1 for d in days(MON, 4)}  # Mon..Thu, nothing yet on Friday
    stats = habit_stats(s, counts, today=MON + timedelta(days=4))
    assert stats.current_streak == 4
    assert not stats.done_today
    assert stats.due_today
    assert stats.completion_rate_30d == 1.0  # today isn't counted against you yet


def test_missed_day_breaks_daily_streak_but_longest_is_kept():
    s = schedule_of("daily", MON, 1, None, None)
    counts = {d: 1 for d in days(MON, 3)}  # Mon..Wed
    counts.update({MON + timedelta(days=4): 1, MON + timedelta(days=5): 1})  # Fri, Sat (Thu missed)
    stats = habit_stats(s, counts, today=MON + timedelta(days=5))
    assert stats.current_streak == 2
    assert stats.longest_streak == 3
    assert stats.completion_rate_30d == 5 / 6


def test_count_habit_needs_target():
    s = schedule_of("daily", MON, 10, None, None)  # "10 pages"
    counts = {MON: 10, MON + timedelta(days=1): 4}
    stats = habit_stats(s, counts, today=MON + timedelta(days=2))
    assert stats.current_streak == 0
    assert stats.longest_streak == 1


def test_days_before_start_are_ignored():
    s = schedule_of("daily", MON + timedelta(days=3), 1, None, None)
    stats = habit_stats(s, {}, today=MON + timedelta(days=3))
    assert stats.current_streak == 0
    assert stats.completion_rate_30d is None  # nothing scheduled before today ends
    future = habit_stats(s, {}, today=MON)
    assert not future.due_today


# ---------- chosen weekdays ----------


def test_unscheduled_days_never_break_streak():
    s = schedule_of("weekdays", MON, 1, [1, 3, 5], None)  # Mon, Wed, Fri
    counts = {
        MON: 1,
        MON + timedelta(days=2): 1,
        MON + timedelta(days=4): 1,
        MON + timedelta(days=7): 1,
    }
    # Next Tuesday: Tue/Thu/Sat/Sun were never scheduled.
    stats = habit_stats(s, counts, today=MON + timedelta(days=8))
    assert stats.current_streak == 4
    assert not stats.due_today
    assert stats.completion_rate_30d == 1.0


def test_missed_scheduled_weekday_breaks_streak():
    s = schedule_of("weekdays", MON, 1, [1, 3, 5], None)
    counts = {MON: 1, MON + timedelta(days=4): 1}  # Wednesday missed
    stats = habit_stats(s, counts, today=MON + timedelta(days=5))
    assert stats.current_streak == 1
    assert stats.longest_streak == 1
    assert stats.completion_rate_30d == 2 / 3


# ---------- X times per week ----------


def test_times_per_week_streak_in_weeks():
    s = schedule_of("times_per_week", MON, 1, None, 3)
    counts = {}
    for w in range(3):  # three full weeks, 3 days each
        for i in (0, 2, 4):
            counts[MON + timedelta(days=7 * w + i)] = 1
    stats = habit_stats(s, counts, today=MON + timedelta(days=21))  # Monday of week 4
    assert stats.streak_unit == "week"
    assert stats.current_streak == 3  # current week can't break it yet
    assert stats.week_done == 0
    assert stats.due_today


def test_times_per_week_short_week_breaks_streak():
    s = schedule_of("times_per_week", MON, 1, None, 3)
    counts = {MON: 1, MON + timedelta(days=1): 1, MON + timedelta(days=2): 1}  # week 1 ok
    counts[MON + timedelta(days=7)] = 1  # week 2 only once
    stats = habit_stats(s, counts, today=MON + timedelta(days=14))
    assert stats.current_streak == 0
    assert stats.longest_streak == 1


def test_times_per_week_not_due_once_target_reached():
    s = schedule_of("times_per_week", MON, 1, None, 2)
    stats = habit_stats(s, {MON: 1, MON + timedelta(days=1): 1}, today=MON + timedelta(days=2))
    assert stats.week_done == 2
    assert not stats.due_today
    assert stats.current_streak == 1


# ---------- repeating tasks ----------


def test_next_due_daily_and_weekly():
    assert next_due_date("daily", MON) == MON + timedelta(days=1)
    assert next_due_date("weekly", MON, [1, 4]) == MON + timedelta(days=3)  # Mon -> Thu
    assert next_due_date("weekly", MON + timedelta(days=3), [1, 4]) == MON + timedelta(days=7)
    assert next_due_date("weekly", MON, []) == MON + timedelta(days=7)
    assert next_due_date("none", MON) is None


def test_next_due_monthly_clamps_and_keeps_anchor():
    jan31 = date(2027, 1, 31)
    feb = next_due_date("monthly", jan31, anchor_day=31)
    assert feb == date(2027, 2, 28)
    assert next_due_date("monthly", feb, anchor_day=31) == date(2027, 3, 31)
    assert add_months(date(2028, 1, 31), 1) == date(2028, 2, 29)  # leap year
    assert add_months(date(2026, 12, 15), 1) == date(2027, 1, 15)
