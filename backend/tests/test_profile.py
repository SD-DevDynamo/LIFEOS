from tests.conftest import signup


def test_profile_requires_login(client):
    assert client.get("/api/profile").status_code == 401
    assert client.patch("/api/profile", json={"name": "X"}).status_code == 401


def test_onboarding_updates_profile(client):
    signup(client)
    res = client.patch(
        "/api/profile",
        json={
            "name": "Asha K",
            "timezone": "Asia/Kolkata",
            "currency": "USD",
            "targets": {"sleep_minutes": 450, "water_ml": 2500},
            "enabled_modules": ["tasks", "health", "tasks", "mood"],
            "onboarded": True,
        },
    )
    assert res.status_code == 200, res.text
    p = res.json()
    assert p["name"] == "Asha K"
    assert p["currency"] == "USD"
    assert p["targets"] == {
        "sleep_minutes": 450,
        "water_ml": 2500,
        "exercise_minutes": 30,
        "study_minutes": 120,
    }
    assert p["enabled_modules"] == ["health", "tasks", "mood"]
    assert p["onboarded"] is True
    assert client.get("/api/auth/me").json()["profile"] == p


def test_profile_validation(client):
    signup(client)
    res = client.patch(
        "/api/profile",
        json={
            "timezone": "Nowhere/City",
            "currency": "rupees",
            "theme": "blue",
            "targets": {"water_ml": 0},
        },
    )
    assert res.status_code == 422
    fields = res.json()["error"]["fields"]
    assert {"timezone", "currency", "theme", "targets.water_ml"} <= set(fields)


def test_profile_rejects_user_id_from_browser(client):
    signup(client)
    res = client.patch("/api/profile", json={"user_id": "00000000-0000-0000-0000-000000000000"})
    assert res.status_code == 422


def test_each_user_sees_only_their_profile(client, new_client):
    signup(client)
    bob = new_client()
    signup(bob, email="bob@example.com")
    bob.patch("/api/profile", json={"name": "Bob"})
    assert client.get("/api/profile").json()["name"] == "Asha"
    assert bob.get("/api/profile").json()["name"] == "Bob"
