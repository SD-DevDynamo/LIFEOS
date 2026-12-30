"""Test setup: a separate PostgreSQL database, migrated once, emptied between tests."""

import os
from collections.abc import Callable, Iterator
from typing import Any

import pytest

from app.config import Settings

_base = Settings()
TEST_DB_URL = os.environ.get("TEST_DATABASE_URL") or _base.test_database_url
if not TEST_DB_URL:
    raise RuntimeError("Set TEST_DATABASE_URL (in backend/.env) to a separate test database.")
if _base.database_url == TEST_DB_URL:
    raise RuntimeError("TEST_DATABASE_URL must not be the same as DATABASE_URL.")

# Must happen before the app (and its engine) is imported.
os.environ["DATABASE_URL"] = TEST_DB_URL
os.environ["ENVIRONMENT"] = "test"
os.environ["FRONTEND_ORIGIN"] = "http://localhost:3000"
os.environ["PROXY_SECRET"] = "test-proxy-secret"
os.environ["SMTP_HOST"] = ""

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.db import SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402

ORIGIN = "http://localhost:3000"
PASSWORD = "correct horse battery"


@pytest.fixture(scope="session", autouse=True)
def _migrated_database() -> Iterator[None]:
    get_settings.cache_clear()
    with engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE"))
        conn.execute(text("CREATE SCHEMA public"))
    cfg = Config(os.path.join(os.path.dirname(__file__), "..", "alembic.ini"))
    cfg.set_main_option(
        "script_location", os.path.join(os.path.dirname(__file__), "..", "migrations")
    )
    cfg.attributes["database_url"] = TEST_DB_URL
    cfg.attributes["configure_logger"] = False
    command.upgrade(cfg, "head")
    yield


@pytest.fixture(autouse=True)
def _clean_tables() -> Iterator[None]:
    yield
    with engine.begin() as conn:
        # Every user-owned table cascades from users.
        conn.execute(text("TRUNCATE users, login_attempts RESTART IDENTITY CASCADE"))


@pytest.fixture
def db() -> Iterator[Session]:
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


def make_client(**headers: str) -> TestClient:
    return TestClient(app, base_url="http://testserver", headers={"Origin": ORIGIN, **headers})


@pytest.fixture
def client() -> Iterator[TestClient]:
    with make_client() as c:
        yield c


@pytest.fixture
def new_client() -> Callable[..., TestClient]:
    return make_client


def signup(
    c: TestClient, email: str = "asha@example.com", password: str = PASSWORD, **extra: Any
) -> dict[str, Any]:
    res = c.post(
        "/api/auth/signup",
        json={
            "name": "Asha",
            "email": email,
            "password": password,
            "gender": "female",
            "age": 22,
            **extra,
        },
    )
    assert res.status_code == 201, res.text
    return dict(res.json())


def login(c: TestClient, email: str = "asha@example.com", password: str = PASSWORD, **extra: Any):
    return c.post("/api/auth/login", json={"email": email, "password": password, **extra})
