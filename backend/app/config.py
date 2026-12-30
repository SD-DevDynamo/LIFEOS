"""Settings read from environment variables (and backend/.env in development)."""

from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    environment: Literal["development", "test", "production"] = "development"
    database_url: str = Field(
        default="postgresql+psycopg://lifeos:lifeos@localhost:5432/lifeos",
        description="SQLAlchemy URL using the psycopg driver",
    )

    # Only used by the test suite; must point at a separate database.
    test_database_url: str = ""

    # The browser-facing address of the Next.js app. Used for the Origin check
    # and to build password reset links.
    frontend_origin: str = "http://localhost:3000"

    # Shared secret the Next.js proxy adds to every forwarded request. When it
    # matches, X-Forwarded-For is trusted for the client IP. Empty = never trust.
    proxy_secret: str = ""

    session_cookie_name: str = "lifeos_session"
    session_days: int = 7
    session_days_remember: int = 30

    reset_token_minutes: int = 30

    # Password reset email. When unset in production, "Forgot password" is hidden.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    smtp_starttls: bool = True

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_host and self.smtp_from)

    @property
    def password_reset_enabled(self) -> bool:
        return not self.is_production or self.smtp_configured


@lru_cache
def get_settings() -> Settings:
    return Settings()
