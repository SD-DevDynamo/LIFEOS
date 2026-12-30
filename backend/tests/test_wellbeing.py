"""Stress check-ins and the Library."""

from datetime import date, timedelta

import pytest

from app.analytics.stress import score, top_tip
from tests.conftest import signup

# ---------- scoring ----------


def test_daily_score_extremes_and_reverse_items():
    # Worst day: max on stress items, 0 on the three positive items.
    assert score("daily", [4, 4, 4, 0, 0, 0]) == (100, "high")
    assert score("daily", [0, 0, 0, 4, 4, 4]) == (0, "low")
    assert score("daily", [2, 2, 2, 2, 2, 2]) == (50, "moderate")


def test_daily_level_bands():
    assert score("daily", [1, 1, 1, 3, 3, 3])[1] == "low"  # 25
    assert score("daily", [3, 3, 3, 1, 1, 1])[1] == "high"  # 75


def test_pss10_scoring_and_bands():
    # Items 4, 5, 7, 8 are reversed.
    assert score("pss10", [0] * 10) == (16, "moderate")
    assert score("pss10", [0, 0, 0, 4, 4, 0, 4, 4, 0, 0]) == (0, "low")
    assert score("pss10", [4, 4, 4, 0, 0, 4, 0, 0, 4, 4]) == (40, "high")
    assert score("pss10", [1, 1, 1, 3, 3, 1, 3, 3, 1, 1]) == (10, "low")


def test_scoring_rejects_bad_answers():
    with pytest.raises(ValueError):
        score("daily", [1, 2, 3])
    with pytest.raises(ValueError):
        score("pss10", [5] * 10)


def test_top_tip_targets_biggest_contributor():
    assert "worries" in top_tip([1, 4, 1, 3, 3, 3])
    assert "trust" in top_tip([1, 1, 1, 3, 3, 0])  # felt least supported


# ---------- API ----------


@pytest.fixture
def asha(client):
    signup(client, timezone="Asia/Kolkata")
    return client


def test_forms_are_served(asha):
    forms = {f["kind"]: f for f in asha.get("/api/stress/forms").json()}
    assert len(forms["daily"]["questions"]) == 6
    assert len(forms["pss10"]["questions"]) == 10
    assert forms["pss10"]["max_score"] == 40


def test_daily_checkin_replaces_same_day(asha):
    first = asha.post("/api/stress", json={"answers": [4, 4, 4, 0, 0, 0], "note": "Rough day"})
    assert first.status_code == 201, first.text
    body = first.json()
    assert (body["score"], body["level"], body["max_score"]) == (100, "high", 100)
    assert body["tip"]

    again = asha.post("/api/stress", json={"answers": [0, 0, 0, 4, 4, 4]}).json()
    assert again["id"] == body["id"]
    assert (again["score"], again["level"], again["tip"], again["note"]) == (0, "low", None, None)
    assert len(asha.get("/api/stress?kind=daily").json()) == 1
    assert asha.get("/api/dashboard").json()["stress"]["id"] == body["id"]


def test_pss_and_daily_are_separate(asha):
    asha.post("/api/stress", json={"answers": [2] * 6})
    pss = asha.post("/api/stress", json={"kind": "pss10", "answers": [2] * 10}).json()
    assert (pss["score"], pss["max_score"]) == (20, 40)
    assert len(asha.get("/api/stress").json()) == 2
    assert [s["kind"] for s in asha.get("/api/stress?kind=pss10").json()] == ["pss10"]


def test_stress_validation(asha):
    assert asha.post("/api/stress", json={"answers": [1, 2, 3]}).status_code == 422
    assert asha.post("/api/stress", json={"answers": [5] * 6}).status_code == 422
    assert asha.post("/api/stress", json={"kind": "pss10", "answers": [1] * 6}).status_code == 422
    future = date.today() + timedelta(days=3)
    res = asha.post("/api/stress", json={"answers": [1] * 6, "log_date": str(future)})
    assert res.status_code == 422


def test_reading_progress_and_bookmarks(asha):
    assert asha.get("/api/reading").json() == {"progress": [], "bookmarks": []}
    assert asha.put("/api/reading/ramayana/progress", json={"position": "2/14"}).status_code == 200
    asha.put("/api/reading/ramayana/progress", json={"position": "2/15"})
    asha.put("/api/reading/bible_kjv/progress", json={"position": "john/3"})
    progress = {p["book"]: p["position"] for p in asha.get("/api/reading").json()["progress"]}
    assert progress == {"ramayana": "2/15", "bible_kjv": "john/3"}

    b = asha.post(
        "/api/reading/bible_kjv/bookmarks",
        json={"position": "john/3", "verse": 16, "excerpt": "For God so loved the world"},
    )
    assert b.status_code == 201
    dup = asha.post("/api/reading/bible_kjv/bookmarks", json={"position": "john/3", "verse": 16})
    assert dup.json()["id"] == b.json()["id"]
    assert len(asha.get("/api/reading").json()["bookmarks"]) == 1
    assert asha.delete(f"/api/reading/bookmarks/{b.json()['id']}").status_code == 200
    assert asha.get("/api/reading").json()["bookmarks"] == []


def test_reading_validation(asha):
    assert asha.put("/api/reading/quran/progress", json={"position": "1/1"}).status_code == 422
    bad = asha.put("/api/reading/ramayana/progress", json={"position": "../etc/passwd"})
    assert bad.status_code == 422


def test_library_module_on_by_default(asha):
    assert "library" in asha.get("/api/profile").json()["enabled_modules"]


def test_user_a_cannot_touch_user_b_wellbeing(asha, new_client):
    bob = new_client()
    signup(bob, email="bob@example.com")
    s = bob.post("/api/stress", json={"answers": [2] * 6}).json()
    bm = bob.post("/api/reading/ramayana/bookmarks", json={"position": "1/1", "verse": 1}).json()
    bob.put("/api/reading/ramayana/progress", json={"position": "5/1"})

    assert asha.get("/api/stress").json() == []
    assert asha.get("/api/reading").json() == {"progress": [], "bookmarks": []}
    assert asha.delete(f"/api/stress/{s['id']}").status_code == 404
    assert asha.delete(f"/api/reading/bookmarks/{bm['id']}").status_code == 404
    assert asha.get("/api/dashboard").json()["stress"] is None
    assert len(bob.get("/api/stress").json()) == 1
    assert len(bob.get("/api/reading").json()["bookmarks"]) == 1
