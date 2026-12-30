import re
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Category, LoginAttempt, PasswordResetToken, Profile, User, UserSession
from app.security import hash_token
from tests.conftest import PASSWORD, login, signup

COOKIE = "lifeos_session"


# ---------- sign up ----------


def test_signup_creates_user_profile_categories_and_session(client, db: Session):
    body = signup(client, email="Asha@Example.com", timezone="Europe/London")

    assert body["user"]["email"] == "asha@example.com"
    assert set(body) == {"user", "profile"}
    assert "password_hash" not in str(body)
    assert body["profile"] == {
        "name": "Asha",
        "timezone": "Europe/London",
        "currency": "INR",
        "theme": "system",
        "enabled_modules": [
            "health",
            "money",
            "tasks",
            "study",
            "habits",
            "mood",
            "goals",
            "gym",
            "cycle",
            "diary",
            "library",
        ],
        "show_weight": False,
        "targets": {
            "sleep_minutes": 480,
            "water_ml": 2000,
            "exercise_minutes": 30,
            "study_minutes": 120,
        },
        "onboarded": False,
        "gender": "female",
        "age": 22,
        "height_cm": None,
    }

    user = db.scalar(select(User))
    assert user is not None
    assert user.password_hash.startswith("$argon2id$")
    assert PASSWORD not in user.password_hash
    assert db.get(Profile, user.id) is not None
    names = set(db.scalars(select(Category.name).where(Category.kind == "expense")))
    assert names == {
        "Food",
        "Transport",
        "Rent",
        "Bills",
        "Shopping",
        "Health",
        "Education",
        "Entertainment",
        "Other",
    }

    token = client.cookies.get(COOKIE)
    assert token
    session = db.scalar(select(UserSession))
    assert session is not None
    assert session.token_hash == hash_token(token)
    assert session.token_hash != token


def test_signup_cookie_flags(client):
    res = client.post(
        "/api/auth/signup",
        json={
            "gender": "male",
            "age": 22,
            "name": "Asha",
            "email": "a@example.com",
            "password": PASSWORD,
        },
    )
    cookie = res.headers["set-cookie"]
    assert "HttpOnly" in cookie
    assert "SameSite=lax" in cookie or "SameSite=Lax" in cookie
    assert "Path=/" in cookie
    assert "Max-Age=604800" in cookie  # 7 days


def test_remember_me_lasts_30_days(client):
    res = client.post(
        "/api/auth/signup",
        json={
            "gender": "male",
            "age": 22,
            "name": "Asha",
            "email": "a@example.com",
            "password": PASSWORD,
            "remember_me": True,
        },
    )
    assert "Max-Age=2592000" in res.headers["set-cookie"]


def test_signup_duplicate_email(client, new_client):
    signup(client)
    res = new_client().post(
        "/api/auth/signup",
        json={
            "gender": "male",
            "age": 22,
            "name": "B",
            "email": "ASHA@example.com",
            "password": PASSWORD,
        },
    )
    assert res.status_code == 409
    assert res.json()["error"]["code"] == "email_taken"


@pytest.mark.parametrize(
    ("password", "field_msg"),
    [
        ("short", "at least 10"),
        ("x" * 129, "at most 128"),
        ("1234567890", "too common"),
        ("qwertyuiop", "too common"),
    ],
)
def test_signup_rejects_bad_passwords(client, password, field_msg):
    res = client.post(
        "/api/auth/signup",
        json={
            "gender": "male",
            "age": 22,
            "name": "Asha",
            "email": "a@example.com",
            "password": password,
        },
    )
    assert res.status_code == 422
    err = res.json()["error"]
    assert err["code"] == "validation_error"
    assert field_msg in err["fields"]["password"]


def test_signup_does_not_force_symbols(client):
    signup(client, password="purple elephants dance")


def test_signup_validates_email_and_timezone(client):
    res = client.post(
        "/api/auth/signup",
        json={
            "gender": "male",
            "age": 22,
            "name": "A",
            "email": "not-an-email",
            "password": PASSWORD,
            "timezone": "Mars/Base",
        },
    )
    fields = res.json()["error"]["fields"]
    assert res.status_code == 422
    assert "email" in fields
    assert "timezone" in fields


# ---------- login ----------


def test_login_success_and_me(client, new_client):
    signup(client)
    c2 = new_client()
    res = login(c2)
    assert res.status_code == 200
    me = c2.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json() == res.json()
    assert me.json()["user"]["email"] == "asha@example.com"


def test_wrong_password_and_unknown_email_get_same_message(client, new_client):
    signup(client)
    wrong = login(new_client(), password="wrong password!!")
    unknown = login(new_client(), email="nobody@example.com")
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()
    assert wrong.json()["error"]["message"] == "Email or password is incorrect"
    assert COOKIE not in wrong.cookies


def test_unknown_email_still_verifies_a_hash(client, monkeypatch):
    calls: list[str] = []
    import app.services.auth as svc

    real = svc.verify_password

    def spy(h: str, p: str) -> bool:
        calls.append(h)
        return real(h, p)

    monkeypatch.setattr(svc, "verify_password", spy)
    login(client, email="nobody@example.com")
    assert len(calls) == 1
    assert calls[0].startswith("$argon2id$")


def test_login_email_is_case_insensitive(client, new_client):
    signup(client)
    assert login(new_client(), email="  ASHA@example.COM ").status_code == 200


def test_blocked_after_five_failures(client, new_client, db: Session):
    signup(client)
    c = new_client()
    for _ in range(5):
        assert login(c, password="wrong password!!").status_code == 401
    blocked = login(c)  # even the right password is refused now
    assert blocked.status_code == 429
    assert "wait" in blocked.json()["error"]["message"].lower()
    assert blocked.headers.get("retry-after") == "900"

    # Attempts older than 15 minutes no longer count.
    db.execute(update(LoginAttempt).values(attempted_at=func.now() - timedelta(minutes=16)))
    db.commit()
    assert login(c).status_code == 200


def test_ip_limit_across_emails(client, new_client):
    signup(client)
    # Same client address for every request, as the proxy would report it.
    c = new_client(**{"X-Forwarded-For": "198.51.100.20", "X-LifeOS-Proxy": "test-proxy-secret"})
    for i in range(30):
        res = login(c, email=f"user{i}@example.com", password="wrong password!!")
        assert res.status_code == 401
    assert login(c).status_code == 429


def test_forwarded_ip_only_trusted_from_proxy(client, new_client, db: Session):
    signup(client)
    spoofed = new_client(**{"X-Forwarded-For": "203.0.113.9"})
    login(spoofed, password="wrong password!!")
    proxied = new_client(
        **{"X-Forwarded-For": "198.51.100.7, 10.0.0.1", "X-LifeOS-Proxy": "test-proxy-secret"}
    )
    login(proxied, password="wrong password!!")
    ips = [str(ip) for ip in db.scalars(select(LoginAttempt.ip_address).order_by(LoginAttempt.id))]
    assert ips[0] != "203.0.113.9"
    assert ips[1] == "198.51.100.7"


def test_login_cleans_up_expired_sessions_and_old_attempts(client, new_client, db: Session):
    signup(client)
    db.execute(update(UserSession).values(expires_at=func.now() - timedelta(days=1)))
    db.add(LoginAttempt(email="x@example.com", ip_address="127.0.0.1", success=False))
    db.commit()
    db.execute(
        update(LoginAttempt)
        .where(LoginAttempt.email == "x@example.com")
        .values(attempted_at=func.now() - timedelta(days=31))
    )
    db.commit()

    assert login(new_client()).status_code == 200
    db.expire_all()
    assert db.scalar(select(func.count()).select_from(UserSession)) == 1
    assert (
        db.scalar(
            select(func.count())
            .select_from(LoginAttempt)
            .where(LoginAttempt.email == "x@example.com")
        )
        == 0
    )


# ---------- sessions ----------


def test_me_requires_login(client):
    res = client.get("/api/auth/me")
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "not_authenticated"


def test_expired_session_is_rejected(client, db: Session):
    signup(client)
    db.execute(update(UserSession).values(expires_at=datetime.now(UTC) - timedelta(seconds=1)))
    db.commit()
    assert client.get("/api/auth/me").status_code == 401


def test_logout_really_ends_the_session(client, new_client, db: Session):
    signup(client)
    token = client.cookies.get(COOKIE)
    res = client.post("/api/auth/logout")
    assert res.status_code == 200
    assert COOKIE in res.headers["set-cookie"]
    assert (
        "Max-Age=0" in res.headers["set-cookie"] or "expires=" in res.headers["set-cookie"].lower()
    )

    # Replaying the old token no longer works.
    replay = new_client()
    replay.cookies.set(COOKIE, token)
    assert replay.get("/api/auth/me").status_code == 401
    session = db.scalar(select(UserSession))
    assert session is not None
    assert session.revoked_at is not None


def test_logout_all(client, new_client):
    signup(client)
    other = new_client()
    login(other)
    assert client.post("/api/auth/logout-all").status_code == 200
    assert other.get("/api/auth/me").status_code == 401


def test_sessions_list_and_revoke(client, new_client):
    signup(client)
    other = new_client(**{"User-Agent": "Phone"})
    login(other)

    sessions = client.get("/api/auth/sessions").json()
    assert len(sessions) == 2
    assert sum(s["current"] for s in sessions) == 1
    phone = next(s for s in sessions if s["user_agent"] == "Phone")

    assert client.delete(f"/api/auth/sessions/{phone['id']}").status_code == 200
    assert other.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me").status_code == 200


def test_cannot_revoke_another_users_session(client, new_client):
    signup(client)
    bob = new_client()
    signup(bob, email="bob@example.com")
    bob_session = bob.get("/api/auth/sessions").json()[0]["id"]

    res = client.delete(f"/api/auth/sessions/{bob_session}")
    assert res.status_code == 404
    assert bob.get("/api/auth/me").status_code == 200


# ---------- passwords ----------


def test_change_password_logs_out_other_devices(client, new_client):
    signup(client)
    other = new_client()
    login(other)

    bad = client.post(
        "/api/auth/change-password",
        json={"current_password": "not my password", "new_password": "a brand new secret"},
    )
    assert bad.status_code == 400
    assert "current_password" in bad.json()["error"]["fields"]

    ok = client.post(
        "/api/auth/change-password",
        json={"current_password": PASSWORD, "new_password": "a brand new secret"},
    )
    assert ok.status_code == 200
    assert client.get("/api/auth/me").status_code == 200
    assert other.get("/api/auth/me").status_code == 401
    assert login(new_client(), password="a brand new secret").status_code == 200


def _reset_link(capsys) -> str:
    out = capsys.readouterr().err
    match = re.search(r"reset-password\?token=([\w-]+)", out)
    assert match, out
    return match.group(1)


def test_forgot_password_same_message_for_unknown_email(client, capsys):
    signup(client)
    known = client.post("/api/auth/forgot-password", json={"email": "asha@example.com"})
    unknown = client.post("/api/auth/forgot-password", json={"email": "nobody@example.com"})
    assert known.status_code == unknown.status_code == 200
    assert known.json() == unknown.json()
    _reset_link(capsys)


def test_reset_link_works_once_and_logs_out_everywhere(client, new_client, capsys, db: Session):
    signup(client)
    client.post("/api/auth/forgot-password", json={"email": "asha@example.com"})
    token = _reset_link(capsys)

    stored = db.scalar(select(PasswordResetToken))
    assert stored is not None
    assert stored.token_hash == hash_token(token)

    anon = new_client()
    first = anon.post(
        "/api/auth/reset-password", json={"token": token, "new_password": "my new long secret"}
    )
    assert first.status_code == 200
    assert client.get("/api/auth/me").status_code == 401  # every device logged out

    second = anon.post(
        "/api/auth/reset-password", json={"token": token, "new_password": "another new secret"}
    )
    assert second.status_code == 400
    assert second.json()["error"]["code"] == "invalid_token"

    assert login(new_client(), password="my new long secret").status_code == 200


def test_reset_link_expires(client, new_client, capsys, db: Session):
    signup(client)
    client.post("/api/auth/forgot-password", json={"email": "asha@example.com"})
    token = _reset_link(capsys)
    db.execute(update(PasswordResetToken).values(expires_at=func.now() - timedelta(minutes=1)))
    db.commit()
    res = new_client().post(
        "/api/auth/reset-password", json={"token": token, "new_password": "my new long secret"}
    )
    assert res.status_code == 400


def test_reset_token_expiry_is_30_minutes(client, capsys, db: Session):
    signup(client)
    client.post("/api/auth/forgot-password", json={"email": "asha@example.com"})
    _reset_link(capsys)
    row = db.scalar(select(PasswordResetToken))
    assert row is not None
    minutes = (row.expires_at - row.created_at).total_seconds() / 60
    assert 29.9 < minutes < 30.1


def test_forgot_password_hidden_in_production_without_smtp(client, monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "environment", "production")
    assert client.get("/api/auth/options").json() == {"password_reset_enabled": False}
    res = client.post("/api/auth/forgot-password", json={"email": "asha@example.com"})
    assert res.status_code == 404


# ---------- cross-site protection ----------


def test_post_without_matching_origin_is_blocked(new_client):
    evil = new_client(Origin="https://evil.example")
    res = evil.post(
        "/api/auth/signup",
        json={
            "gender": "male",
            "age": 22,
            "name": "A",
            "email": "a@example.com",
            "password": PASSWORD,
        },
    )
    assert res.status_code == 403
    assert res.json()["error"]["code"] == "bad_origin"

    from fastapi.testclient import TestClient

    from app.main import app

    no_origin = TestClient(app)
    assert (
        no_origin.post(
            "/api/auth/login", json={"email": "a@example.com", "password": "x"}
        ).status_code
        == 403
    )
