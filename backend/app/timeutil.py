"""Dates in the user's own time zone, never the server's."""

import calendar
from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo


def now_utc() -> datetime:
    return datetime.now(UTC)


def local_date(moment: datetime, tz: str) -> date:
    """The calendar date of `moment` as seen in time zone `tz`."""
    if moment.tzinfo is None:
        raise ValueError("moment must be timezone-aware")
    return moment.astimezone(ZoneInfo(tz)).date()


def today_in(tz: str, now: datetime | None = None) -> date:
    return local_date(now or now_utc(), tz)


def add_months(d: date, months: int, anchor_day: int | None = None) -> date:
    """Move `d` by whole months, keeping `anchor_day` (default d.day) or the
    last day of the month when that day doesn't exist (31 Jan -> 28/29 Feb)."""
    month_index = d.month - 1 + months
    year = d.year + month_index // 12
    month = month_index % 12 + 1
    day = anchor_day or d.day
    return date(year, month, min(day, calendar.monthrange(year, month)[1]))


def week_start(d: date) -> date:
    """Monday of the week containing `d`."""
    return d - timedelta(days=d.weekday())
