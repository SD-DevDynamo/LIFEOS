"""Phase 2 API tests: water, sleep, mood, tasks, habits, dashboard."""

from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Task
from app.timeutil import local_date, today_in
from tests.conftest import signup

KOLKATA = ZoneInfo("Asia/Kolkata")


def iso(dt: datetime) -> str:
    return dt.isoformat()


@pytest.fixture
def asha(client):
    signup(client, timezone="Asia/Kolkata")
    return client


# ---------- time zones ----------


def test_kolkata_just_after_midnight_is_the_new_day():
    # 00:10 in Kolkata on 1 Jan is still 31 Dec in UTC.
    moment = datetime(2026, 12, 31, 18, 40, tzinfo=UTC)
    assert local_date(moment, "Asia/Kolkata") == date(2027, 1, 1)
    assert local_date(moment, "UTC") == date(2026, 12, 31)
    assert today_in("Asia/Kolkata", now=moment) == date(2027, 1, 1)


def test_water_log_date_uses_user_timezone(asha):
    moment = datetime(2026, 12, 29, 18, 40, tzinfo=UTC)  # 00:10 on 30 Dec in Kolkata
    res = asha.post("/api/water", json={"amount_ml": 250, "logged_at": iso(moment)})
    assert res.status_code == 201, res.text
    assert res.json()["log_date"] == "2026-12-30"


# ---------- water ----------


def test_water_crud(asha):
    a = asha.post("/api/water", json={"amount_ml": 250}).json()
    asha.post("/api/water", json={"amount_ml": 500})
    assert len(asha.get("/api/water").json()) == 2

    assert asha.patch(f"/api/water/{a['id']}", json={"amount_ml": 300}).json()["amount_ml"] == 300
    assert asha.delete(f"/api/water/{a['id']}").status_code == 200
    assert [w["amount_ml"] for w in asha.get("/api/water").json()] == [500]

    assert asha.post("/api/water", json={"amount_ml": 0}).status_code == 422
    assert asha.post("/api/water", json={"amount_ml": 5001}).status_code == 422


# ---------- sleep ----------


def test_sleep_across_midnight_belongs_to_wake_date(asha):
    bed = datetime(2026, 12, 28, 23, 30, tzinfo=KOLKATA)
    wake = datetime(2026, 12, 29, 7, 15, tzinfo=KOLKATA)
    res = asha.post("/api/sleep", json={"bed_at": iso(bed), "wake_at": iso(wake), "quality": 4})
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["log_date"] == "2026-12-29"
    assert body["duration_minutes"] == 465


def test_sleep_validation(asha):
    wake = datetime(2026, 12, 29, 7, 0, tzinfo=KOLKATA)
    backwards = asha.post(
        "/api/sleep", json={"bed_at": iso(wake), "wake_at": iso(wake - timedelta(hours=1))}
    )
    assert backwards.status_code == 422
    too_long = asha.post(
        "/api/sleep", json={"bed_at": iso(wake - timedelta(hours=25)), "wake_at": iso(wake)}
    )
    assert too_long.status_code == 422
    future = datetime.now(UTC) + timedelta(days=1)
    res = asha.post(
        "/api/sleep", json={"bed_at": iso(future - timedelta(hours=8)), "wake_at": iso(future)}
    )
    assert res.status_code == 422
    naive = asha.post(
        "/api/sleep", json={"bed_at": "2026-12-28T23:00:00", "wake_at": "2026-12-29T07:00:00"}
    )
    assert naive.status_code == 422


def test_sleep_update_moves_log_date(asha):
    bed = datetime(2026, 12, 20, 23, 0, tzinfo=KOLKATA)
    s = asha.post(
        "/api/sleep", json={"bed_at": iso(bed), "wake_at": iso(bed + timedelta(hours=8))}
    ).json()
    later = bed + timedelta(days=1)
    res = asha.patch(
        f"/api/sleep/{s['id']}",
        json={"bed_at": iso(later), "wake_at": iso(later + timedelta(hours=7))},
    )
    assert res.json()["log_date"] == "2026-12-22"
    assert asha.patch(f"/api/sleep/{s['id']}", json={"quality": 9}).status_code == 422
    assert asha.delete(f"/api/sleep/{s['id']}").status_code == 200


# ---------- mood ----------


def test_mood_several_per_day_and_average(asha):
    asha.post("/api/mood", json={"mood": 2, "energy": 3, "tags": ["work", "work"]})
    m = asha.post("/api/mood", json={"mood": 5, "note": "Nice walk"}).json()
    assert m["tags"] == []
    dash = asha.get("/api/dashboard").json()
    assert dash["mood"]["count"] == 2
    assert dash["mood"]["average"] == 3.5
    assert dash["mood"]["latest"]["id"] == m["id"]

    upd = asha.patch(f"/api/mood/{m['id']}", json={"tags": ["friends"], "note": ""}).json()
    assert upd["tags"] == ["friends"]
    assert upd["note"] is None
    assert asha.post("/api/mood", json={"mood": 6}).status_code == 422
    assert asha.post("/api/mood", json={"mood": 3, "tags": ["sport"]}).status_code == 422


# ---------- tasks ----------


def _today(asha) -> date:
    return date.fromisoformat(asha.get("/api/dashboard").json()["date"])


def test_task_views(asha):
    today = _today(asha)
    asha.post("/api/tasks", json={"title": "Today", "due_date": str(today)})
    asha.post("/api/tasks", json={"title": "Late", "due_date": str(today - timedelta(days=2))})
    asha.post("/api/tasks", json={"title": "Soon", "due_date": str(today + timedelta(days=3))})
    asha.post("/api/tasks", json={"title": "Someday"})

    def titles(view: str) -> list[str]:
        return [t["title"] for t in asha.get(f"/api/tasks?view={view}").json()]

    assert titles("today") == ["Today"]
    assert titles("overdue") == ["Late"]
    assert titles("upcoming") == ["Soon", "Someday"]
    assert titles("completed") == []


def test_subtasks(asha):
    parent = asha.post("/api/tasks", json={"title": "Trip"}).json()
    sub = asha.post("/api/tasks", json={"title": "Pack", "parent_task_id": parent["id"]}).json()
    nested = asha.post("/api/tasks", json={"title": "Socks", "parent_task_id": sub["id"]})
    assert nested.status_code == 422
    got = asha.get(f"/api/tasks/{parent['id']}").json()
    assert [s["title"] for s in got["subtasks"]] == ["Pack"]
    # Subtasks don't show up as top-level tasks.
    assert [t["title"] for t in asha.get("/api/tasks?view=upcoming").json()] == ["Trip"]


def test_task_validation(asha):
    assert asha.post("/api/tasks", json={"title": "   "}).status_code == 422
    assert asha.post("/api/tasks", json={"title": "x", "due_time": "09:00"}).status_code == 422
    assert asha.post("/api/tasks", json={"title": "x", "repeat_type": "daily"}).status_code == 422


def test_complete_repeating_task_creates_next_exactly_once(asha, db: Session):
    today = _today(asha)
    t = asha.post(
        "/api/tasks",
        json={"title": "Water plants", "due_date": str(today), "repeat_type": "daily"},
    ).json()
    asha.post("/api/tasks", json={"title": "Fill can", "parent_task_id": t["id"]})

    first = asha.post(f"/api/tasks/{t['id']}/complete").json()
    assert first["task"]["completed_at"] is not None
    nxt = first["next_task"]
    assert nxt["due_date"] == str(today + timedelta(days=1))
    assert [s["title"] for s in nxt["subtasks"]] == ["Fill can"]

    # Completing again (or un-completing and completing) never makes a second copy.
    again = asha.post(f"/api/tasks/{t['id']}/complete").json()
    assert again["next_task"] is None
    asha.patch(f"/api/tasks/{t['id']}", json={"completed": False})
    asha.patch(f"/api/tasks/{t['id']}", json={"completed": True})
    copies = db.scalar(select(func.count()).select_from(Task).where(Task.title == "Water plants"))
    assert copies == 2


def test_weekly_and_monthly_repeats(asha):
    mon = date(2027, 1, 4)
    w = asha.post(
        "/api/tasks",
        json={"title": "Gym", "due_date": str(mon), "repeat_type": "weekly", "repeat_days": [1, 4]},
    ).json()
    assert asha.post(f"/api/tasks/{w['id']}/complete").json()["next_task"]["due_date"] == str(
        date(2027, 1, 7)
    )

    m = asha.post(
        "/api/tasks",
        json={"title": "Rent", "due_date": "2027-01-31", "repeat_type": "monthly"},
    ).json()
    feb = asha.post(f"/api/tasks/{m['id']}/complete").json()["next_task"]
    assert feb["due_date"] == "2027-02-28"
    mar = asha.post(f"/api/tasks/{feb['id']}/complete").json()["next_task"]
    assert mar["due_date"] == "2027-03-31"


def test_task_update_and_delete(asha):
    t = asha.post("/api/tasks", json={"title": "Draft", "tags": [" Work ", "work", "Home"]}).json()
    assert t["tags"] == ["work", "home"]
    u = asha.patch(f"/api/tasks/{t['id']}", json={"title": "Final", "priority": "high"}).json()
    assert (u["title"], u["priority"]) == ("Final", "high")
    assert asha.delete(f"/api/tasks/{t['id']}").status_code == 200
    assert asha.get(f"/api/tasks/{t['id']}").status_code == 404


# ---------- habits ----------


def test_habit_checkins_and_streaks(asha):
    today = _today(asha)
    start = today - timedelta(days=3)
    h = asha.post(
        "/api/habits",
        json={"name": "Read", "target_count": 10, "unit": "pages", "starts_on": str(start)},
    ).json()
    assert h["stats"]["current_streak"] == 0

    for i in range(3):
        d = start + timedelta(days=i)
        assert asha.put(f"/api/habits/{h['id']}/logs/{d}", json={"count": 12}).status_code == 200
    got = asha.get(f"/api/habits/{h['id']}").json()
    assert got["stats"]["current_streak"] == 3  # today not done yet, not a miss
    assert got["stats"]["due_today"] is True

    asha.put(f"/api/habits/{h['id']}/logs/{today}", json={"count": 4})
    got = asha.get(f"/api/habits/{h['id']}").json()
    assert got["today_count"] == 4
    assert got["stats"]["done_today"] is False  # 4 of 10 pages

    asha.put(f"/api/habits/{h['id']}/logs/{today}", json={"count": 10})
    assert asha.get(f"/api/habits/{h['id']}").json()["stats"]["current_streak"] == 4

    asha.delete(f"/api/habits/{h['id']}/logs/{today}")
    assert asha.get(f"/api/habits/{h['id']}").json()["today_count"] == 0

    future = asha.put(f"/api/habits/{h['id']}/logs/{today + timedelta(days=1)}", json={})
    assert future.status_code == 422
    before = asha.put(f"/api/habits/{h['id']}/logs/{start - timedelta(days=1)}", json={})
    assert before.status_code == 422


def test_habit_archive_keeps_history(asha):
    today = _today(asha)
    h = asha.post("/api/habits", json={"name": "Stretch"}).json()
    asha.put(f"/api/habits/{h['id']}/logs/{today}", json={})
    asha.patch(f"/api/habits/{h['id']}", json={"archived": True})
    assert "Stretch" not in [x["name"] for x in asha.get("/api/habits").json()]
    archived = asha.get("/api/habits?include_archived=true").json()
    assert next(x for x in archived if x["name"] == "Stretch")["archived_at"] is not None
    logs = asha.get(f"/api/habits/{h['id']}/logs?from={today}&to={today}").json()
    assert len(logs) == 1


def test_habit_schedule_validation(asha):
    assert (
        asha.post("/api/habits", json={"name": "x", "schedule_type": "weekdays"}).status_code == 422
    )
    assert (
        asha.post("/api/habits", json={"name": "x", "schedule_type": "times_per_week"}).status_code
        == 422
    )
    ok = asha.post(
        "/api/habits", json={"name": "Run", "schedule_type": "weekdays", "weekdays": [5, 1, 1]}
    ).json()
    assert ok["weekdays"] == [1, 5]


# ---------- dashboard ----------


def test_dashboard_for_new_user_is_empty_not_zero(asha):
    d = asha.get("/api/dashboard").json()
    assert d["water"] == {"total_ml": 0, "target_ml": 2000, "last_entry": None}
    assert d["sleep"] is None
    assert d["mood"] is None
    assert sorted(h["name"] for h in d["habits"]) == ["Gym", "Meditation", "Yoga"]  # defaults
    assert d["tasks"] == {"due_today": [], "overdue_count": 0}
    assert d["stress"] is None
    assert d["timezone"] == "Asia/Kolkata"


def test_dashboard_water_total(asha):
    asha.post("/api/water", json={"amount_ml": 250})
    last = asha.post("/api/water", json={"amount_ml": 500}).json()
    w = asha.get("/api/dashboard").json()["water"]
    assert w["total_ml"] == 750
    assert w["last_entry"]["id"] == last["id"]


# ---------- ownership: user A can't touch user B's rows ----------


def _bobs_rows(bob) -> dict[str, str]:
    today = _today(bob)
    wake = datetime.now(UTC) - timedelta(hours=1)
    return {
        "water": bob.post("/api/water", json={"amount_ml": 250}).json()["id"],
        "sleep": bob.post(
            "/api/sleep", json={"bed_at": iso(wake - timedelta(hours=7)), "wake_at": iso(wake)}
        ).json()["id"],
        "mood": bob.post("/api/mood", json={"mood": 3}).json()["id"],
        "tasks": bob.post("/api/tasks", json={"title": "Bob's", "due_date": str(today)}).json()[
            "id"
        ],
        "habits": bob.post("/api/habits", json={"name": "Bob's habit"}).json()["id"],
    }


PATCH_BODIES = {
    "water": {"amount_ml": 1},
    "sleep": {"quality": 1},
    "mood": {"mood": 1},
    "tasks": {"title": "hacked"},
    "habits": {"name": "hacked"},
}


@pytest.mark.parametrize("area", ["water", "sleep", "mood", "tasks", "habits"])
def test_user_a_cannot_read_change_or_delete_user_b_rows(asha, new_client, area):
    bob = new_client()
    signup(bob, email="bob@example.com")
    rows = _bobs_rows(bob)
    target = rows[area]

    # Not visible in A's lists.
    if area == "tasks":
        assert asha.get("/api/tasks?view=today").json() == []
    else:
        assert all(r["id"] != target for r in asha.get(f"/api/{area}").json())

    assert asha.patch(f"/api/{area}/{target}", json=PATCH_BODIES[area]).status_code == 404
    assert asha.delete(f"/api/{area}/{target}").status_code == 404
    if area in ("tasks", "habits"):
        assert asha.get(f"/api/{area}/{target}").status_code == 404

    # B's row is unchanged.
    if area == "tasks":
        assert bob.get(f"/api/tasks/{target}").json()["title"] == "Bob's"
    elif area == "habits":
        assert bob.get(f"/api/habits/{target}").json()["name"] == "Bob's habit"
    else:
        assert any(r["id"] == target for r in bob.get(f"/api/{area}").json())


def test_user_a_cannot_link_or_log_against_user_b(asha, new_client):
    bob = new_client()
    signup(bob, email="bob@example.com")
    rows = _bobs_rows(bob)
    today = _today(bob)

    # Can't add a subtask under B's task, or complete it.
    res = asha.post("/api/tasks", json={"title": "sneaky", "parent_task_id": rows["tasks"]})
    assert res.status_code == 404
    assert asha.post(f"/api/tasks/{rows['tasks']}/complete").status_code == 404

    # Can't check in, read logs or remove a check-in on B's habit.
    assert asha.put(f"/api/habits/{rows['habits']}/logs/{today}", json={}).status_code == 404
    assert asha.get(f"/api/habits/{rows['habits']}/logs?from={today}&to={today}").status_code == 404
    assert asha.delete(f"/api/habits/{rows['habits']}/logs/{today}").status_code == 404

    # A's dashboard shows none of B's data.
    d = asha.get("/api/dashboard").json()
    assert d["water"]["total_ml"] == 0
    assert all(h["id"] != rows["habits"] for h in d["habits"])
    assert d["tasks"]["due_today"] == []


def test_user_id_in_body_is_rejected(asha, new_client):
    bob = new_client()
    bob_id = signup(bob, email="bob@example.com")["user"]["id"]
    res = asha.post("/api/water", json={"amount_ml": 250, "user_id": bob_id})
    assert res.status_code == 422
