"""Diary, cycle tracking, gym, weight/BMI, profile fields and default habits."""

from datetime import date, timedelta

import pytest

from tests.conftest import signup


@pytest.fixture
def asha(client):
    signup(client, timezone="Asia/Kolkata")
    return client


def _today(c) -> date:
    return date.fromisoformat(c.get("/api/dashboard").json()["date"])


# ---------- sign-up extras ----------


def test_signup_requires_gender_and_age(client):
    res = client.post(
        "/api/auth/signup",
        json={"name": "A", "email": "a@example.com", "password": "correct horse battery"},
    )
    assert res.status_code == 422
    assert {"gender", "age"} <= set(res.json()["error"]["fields"])
    bad = client.post(
        "/api/auth/signup",
        json={
            "name": "A",
            "email": "a@example.com",
            "password": "correct horse battery",
            "gender": "other",
            "age": 5,
        },
    )
    assert {"gender", "age"} <= set(bad.json()["error"]["fields"])


def test_new_account_gets_default_habits(asha):
    names = sorted(h["name"] for h in asha.get("/api/habits").json())
    assert names == ["Gym", "Meditation", "Yoga"]


def test_profile_age_gender_height(asha):
    p = asha.patch("/api/profile", json={"age": 30, "gender": "male", "height_cm": 172.5}).json()
    assert (p["age"], p["gender"], p["height_cm"]) == (30, "male", "172.5")
    assert asha.patch("/api/profile", json={"height_cm": 20}).status_code == 422


# ---------- diary ----------


def test_diary_crud_and_search(asha):
    a = asha.post("/api/diary", json={"title": "Monday", "body": "Long walk by the lake."}).json()
    asha.post("/api/diary", json={"body": "Exam stress, but okay."})
    assert len(asha.get("/api/diary").json()) == 2
    assert [e["id"] for e in asha.get("/api/diary?q=LAKE").json()] == [a["id"]]
    assert asha.get("/api/diary?q=%25").json() != []  # % is treated as text, not a wildcard bomb

    upd = asha.patch(f"/api/diary/{a['id']}", json={"title": "", "body": "Edited"}).json()
    assert (upd["title"], upd["body"]) == (None, "Edited")
    assert asha.post("/api/diary", json={"body": "   "}).status_code == 422
    future = str(_today(asha) + timedelta(days=1))
    assert asha.post("/api/diary", json={"body": "x", "entry_date": future}).status_code == 422
    assert asha.delete(f"/api/diary/{a['id']}").status_code == 200


# ---------- cycle ----------


def test_cycle_self_and_loved_one(asha):
    today = _today(asha)
    me = asha.post("/api/cycle/people", json={"name": "Me", "is_self": True}).json()
    assert me["prediction"]["next_start"] is None
    dup = asha.post("/api/cycle/people", json={"name": "Me again", "is_self": True})
    assert dup.status_code == 409

    first = today - timedelta(days=40)
    asha.post(
        f"/api/cycle/people/{me['id']}/periods",
        json={"start_date": str(first), "end_date": str(first + timedelta(days=4))},
    )
    second = today - timedelta(days=10)
    res = asha.post(
        f"/api/cycle/people/{me['id']}/periods",
        json={"start_date": str(second), "flow": "medium", "symptoms": ["cramps", "cramps"]},
    ).json()
    assert res["prediction"]["cycle_days"] == 30
    assert res["prediction"]["next_start"] == str(second + timedelta(days=30))
    assert res["periods"][0]["symptoms"] == ["cramps"]

    again = asha.post(f"/api/cycle/people/{me['id']}/periods", json={"start_date": str(second)})
    assert again.status_code == 409
    future = asha.post(
        f"/api/cycle/people/{me['id']}/periods",
        json={"start_date": str(today + timedelta(days=2))},
    )
    assert future.status_code == 422

    partner = asha.post(
        "/api/cycle/people", json={"name": "Priya", "relation": "Partner", "cycle_days": 30}
    ).json()
    people = asha.get("/api/cycle").json()
    assert [p["name"] for p in people] == ["Me", "Priya"]
    assert partner["is_self"] is False

    pid = res["periods"][0]["id"]
    upd = asha.patch(
        f"/api/cycle/periods/{pid}", json={"end_date": str(second + timedelta(days=5))}
    )
    assert upd.status_code == 200
    assert asha.delete(f"/api/cycle/periods/{pid}").status_code == 200
    assert asha.delete(f"/api/cycle/people/{partner['id']}").status_code == 200


# ---------- gym ----------


def test_workout_with_sets_ticks_gym_habit(asha):
    w = asha.post(
        "/api/workouts",
        json={
            "name": "Push day",
            "duration_minutes": 50,
            "sets": [
                {"exercise": "Bench  press", "reps": 8, "weight_kg": 60},
                {"exercise": "Bench press", "reps": 6, "weight_kg": 65},
                {"exercise": "Push-ups", "reps": 20},
            ],
        },
    )
    assert w.status_code == 201, w.text
    body = w.json()
    assert [s["exercise"] for s in body["sets"]] == ["Bench press", "Bench press", "Push-ups"]
    assert body["volume_kg"] == "870.00"

    gym = next(h for h in asha.get("/api/habits").json() if h["name"] == "Gym")
    assert gym["today_count"] == 1

    stats = {s["exercise"]: s for s in asha.get("/api/workouts/exercises").json()}
    assert stats["Bench press"]["best_weight_kg"] == "65.00"
    assert stats["Bench press"]["times"] == 1

    upd = asha.patch(
        f"/api/workouts/{body['id']}",
        json={"sets": [{"exercise": "Squat", "reps": 5, "weight_kg": 80}]},
    ).json()
    assert [s["exercise"] for s in upd["sets"]] == ["Squat"]
    assert asha.delete(f"/api/workouts/{body['id']}").status_code == 200
    assert asha.get("/api/workouts").json() == []


# ---------- weight and BMI ----------


def test_weight_upsert_and_bmi(asha):
    asha.post("/api/weight", json={"weight_kg": 70.5})
    w = asha.post("/api/weight", json={"weight_kg": 70.2}).json()
    rows = asha.get("/api/weight").json()
    assert len(rows) == 1 and rows[0]["weight_kg"] == "70.20" and rows[0]["id"] == w["id"]

    b = asha.get("/api/bmi?weight_kg=70&height_cm=175").json()
    assert b["bmi"] == "22.9"
    assert b["category"] == "In the healthy range"
    assert asha.get("/api/bmi?weight_kg=70&height_cm=10").status_code == 422


# ---------- ownership ----------


def test_user_a_cannot_touch_user_b_personal_rows(asha, new_client):
    bob = new_client()
    signup(bob, email="bob@example.com")
    d = bob.post("/api/diary", json={"body": "Bob's secret"}).json()
    person = bob.post("/api/cycle/people", json={"name": "Bob's partner"}).json()
    per = bob.post(
        f"/api/cycle/people/{person['id']}/periods", json={"start_date": str(_today(bob))}
    ).json()
    w = bob.post("/api/workouts", json={"name": "Legs"}).json()
    wt = bob.post("/api/weight", json={"weight_kg": 80}).json()

    assert asha.get("/api/diary").json() == []
    assert asha.get("/api/cycle").json() == []
    assert asha.get("/api/workouts").json() == []
    assert asha.get("/api/weight").json() == []

    assert asha.patch(f"/api/diary/{d['id']}", json={"body": "hacked"}).status_code == 404
    assert asha.delete(f"/api/diary/{d['id']}").status_code == 404
    assert asha.patch(f"/api/cycle/people/{person['id']}", json={"name": "x"}).status_code == 404
    link = asha.post(
        f"/api/cycle/people/{person['id']}/periods", json={"start_date": str(_today(asha))}
    )
    assert link.status_code == 404
    pid = per["periods"][0]["id"]
    assert asha.delete(f"/api/cycle/periods/{pid}").status_code == 404
    assert asha.patch(f"/api/workouts/{w['id']}", json={"name": "x"}).status_code == 404
    assert asha.delete(f"/api/workouts/{w['id']}").status_code == 404
    assert asha.delete(f"/api/weight/{wt['id']}").status_code == 404

    assert bob.get("/api/diary").json()[0]["body"] == "Bob's secret"
    assert len(bob.get("/api/cycle").json()[0]["periods"]) == 1
