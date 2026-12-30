from datetime import date, timedelta
from decimal import Decimal

from app.analytics.body import Period, bmi, predict_cycle

D = date(2026, 10, 1)


def test_no_periods_uses_usual_lengths():
    p = predict_cycle([], 28, 5, D)
    assert (p.cycle_days, p.period_days, p.based_on_cycles) == (28, 5, 0)
    assert p.next_start is None and not p.on_period


def test_average_of_logged_cycles():
    starts = [D, D + timedelta(days=30), D + timedelta(days=60)]
    periods = [Period(s, s + timedelta(days=4)) for s in starts]
    today = D + timedelta(days=70)
    p = predict_cycle(periods, 28, 5, today)
    assert p.cycle_days == 30
    assert p.period_days == 5
    assert p.based_on_cycles == 2
    assert p.next_start == D + timedelta(days=90)
    assert p.days_until_next == 20
    assert p.cycle_day == 11
    assert not p.on_period
    # Ovulation about 14 days before the next start; window 5 days before to 1 after.
    assert p.fertile_start == D + timedelta(days=71)
    assert p.fertile_end == D + timedelta(days=77)


def test_on_period_and_open_ended_period():
    p = predict_cycle([Period(D, None)], 28, 5, D + timedelta(days=2))
    assert p.on_period
    assert p.cycle_day == 3
    p2 = predict_cycle([Period(D, None)], 28, 5, D + timedelta(days=6))
    assert not p2.on_period


def test_gaps_outside_range_are_ignored():
    # 90-day gap = probably a missed log, not a 90-day cycle.
    periods = [
        Period(D, None),
        Period(D + timedelta(days=28), None),
        Period(D + timedelta(days=118), None),
    ]
    p = predict_cycle(periods, 30, 5, D + timedelta(days=120))
    assert p.cycle_days == 28
    assert p.based_on_cycles == 1


def test_late_and_rolled_forward():
    late = predict_cycle([Period(D, D + timedelta(days=4))], 28, 5, D + timedelta(days=31))
    assert late.late_by_days == 3
    assert late.days_until_next == 0
    rolled = predict_cycle([Period(D, D + timedelta(days=4))], 28, 5, D + timedelta(days=60))
    assert rolled.late_by_days == 0
    assert rolled.next_start == D + timedelta(days=84)


def test_bmi_values_and_categories():
    b = bmi(Decimal("70"), Decimal("175"))
    assert b.value == Decimal("22.9")
    assert b.category == "In the healthy range"
    assert b.asian_category == "In the healthy range"
    assert (b.healthy_min_kg, b.healthy_max_kg) == (Decimal("56.7"), Decimal("76.3"))

    b2 = bmi(Decimal("74"), Decimal("175"))  # 24.2
    assert b2.category == "In the healthy range"
    assert b2.asian_category == "Above the healthy range"
    assert bmi(Decimal("50"), Decimal("175")).category == "Below the healthy range"
    assert bmi(Decimal("100"), Decimal("175")).category == "Well above the healthy range"


def test_regularity_needs_two_cycles():
    one = predict_cycle(
        [Period(D, None), Period(D + timedelta(days=28), None)], 28, 5, D + timedelta(days=30)
    )
    assert one.regularity is None and one.variation_days is None
    starts = [0, 28, 57, 84, 113]
    p = predict_cycle(
        [Period(D + timedelta(days=s), None) for s in starts], 28, 5, D + timedelta(days=115)
    )
    assert p.variation_days == 1
    assert p.regularity == "Very regular"
    wild = [0, 22, 58, 80, 120]
    q = predict_cycle(
        [Period(D + timedelta(days=s), None) for s in wild], 28, 5, D + timedelta(days=121)
    )
    assert q.regularity == "Irregular"
