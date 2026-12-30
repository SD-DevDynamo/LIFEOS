"""Cycle predictions and BMI. Pure functions, no database."""

from dataclasses import dataclass
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from itertools import pairwise
from statistics import mean, pstdev

# ---------- menstrual cycle ----------

MIN_CYCLE, MAX_CYCLE = 15, 60


@dataclass(frozen=True)
class Period:
    start: date
    end: date | None


@dataclass(frozen=True)
class CyclePrediction:
    cycle_days: int
    period_days: int
    based_on_cycles: int  # 0 = using the person's usual lengths
    last_start: date | None
    next_start: date | None
    days_until_next: int | None
    cycle_day: int | None  # 1 = first day of the current period
    on_period: bool
    fertile_start: date | None
    fertile_end: date | None
    late_by_days: int  # 0 unless the predicted start has passed with nothing logged
    variation_days: int | None  # typical +/- around the average cycle; needs 2+ cycles
    regularity: str | None  # "Very regular" ... "Irregular"; None = not enough data


def regularity_label(variation: int) -> str:
    if variation <= 2:
        return "Very regular"
    if variation <= 4:
        return "Regular"
    if variation <= 7:
        return "Somewhat irregular"
    return "Irregular"


def predict_cycle(
    periods: list[Period], usual_cycle: int, usual_period: int, today: date
) -> CyclePrediction:
    """Estimate the next period from the last few logged starts.

    Uses the average of up to the last 6 gaps between starts (ignoring gaps
    outside 15-60 days, which are usually a missed log). An estimate only.
    """
    starts = sorted({p.start for p in periods if p.start <= today})
    gaps = [(b - a).days for a, b in pairwise(starts) if MIN_CYCLE <= (b - a).days <= MAX_CYCLE][
        -6:
    ]
    cycle = round(mean(gaps)) if gaps else usual_cycle

    lengths = [
        (p.end - p.start).days + 1 for p in periods if p.end is not None and p.start <= today
    ][-6:]
    period_len = round(mean(lengths)) if lengths else usual_period

    variation = round(pstdev(gaps)) if len(gaps) >= 2 else None
    regularity = regularity_label(variation) if variation is not None else None

    if not starts:
        return CyclePrediction(
            cycle, period_len, 0, None, None, None, None, False, None, None, 0, None, None
        )

    last = starts[-1]
    last_period = max((p for p in periods if p.start == last), key=lambda p: p.end or p.start)
    if last_period.end is not None:
        on_period = last <= today <= last_period.end
    else:
        on_period = (today - last).days < period_len
    next_start = last + timedelta(days=cycle)
    late = 0
    if not on_period and next_start <= today:
        late = (today - next_start).days
        if late >= cycle:
            # More than a whole cycle late usually means a period wasn't logged:
            # roll the estimate forward instead of reporting a huge delay.
            while next_start <= today:
                next_start += timedelta(days=cycle)
            late = 0
    ovulation = next_start - timedelta(days=14)
    return CyclePrediction(
        cycle_days=cycle,
        period_days=period_len,
        based_on_cycles=len(gaps),
        last_start=last,
        next_start=next_start,
        days_until_next=max(0, (next_start - today).days),
        cycle_day=(today - last).days + 1,
        on_period=on_period,
        fertile_start=ovulation - timedelta(days=5),
        fertile_end=ovulation + timedelta(days=1),
        late_by_days=late,
        variation_days=variation,
        regularity=regularity,
    )


# ---------- BMI ----------


@dataclass(frozen=True)
class Bmi:
    value: Decimal
    category: str  # WHO adult categories
    asian_category: str  # WHO expert consultation cut-offs for Asian adults
    healthy_min_kg: Decimal
    healthy_max_kg: Decimal


def _cat(bmi: Decimal, over: Decimal, obese: Decimal) -> str:
    if bmi < Decimal("18.5"):
        return "Below the healthy range"
    if bmi < over:
        return "In the healthy range"
    if bmi < obese:
        return "Above the healthy range"
    return "Well above the healthy range"


def bmi(weight_kg: Decimal, height_cm: Decimal) -> Bmi:
    m = height_cm / Decimal(100)
    value = (weight_kg / (m * m)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    q = Decimal("0.1")
    return Bmi(
        value=value,
        category=_cat(value, Decimal(25), Decimal(30)),
        asian_category=_cat(value, Decimal(23), Decimal("27.5")),
        healthy_min_kg=(Decimal("18.5") * m * m).quantize(q, rounding=ROUND_HALF_UP),
        healthy_max_kg=(Decimal("24.9") * m * m).quantize(q, rounding=ROUND_HALF_UP),
    )
