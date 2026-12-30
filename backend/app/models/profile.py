import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    CHAR,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    SmallInteger,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, created_at_col, updated_at_col

ALL_MODULES = (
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
)


class Profile(Base):
    __tablename__ = "profiles"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    name: Mapped[str] = mapped_column(Text, nullable=False)
    timezone: Mapped[str] = mapped_column(Text, nullable=False, server_default="Asia/Kolkata")
    currency: Mapped[str] = mapped_column(CHAR(3), nullable=False, server_default="INR")
    theme: Mapped[str] = mapped_column(Text, nullable=False, server_default="system")
    sleep_target_minutes: Mapped[int] = mapped_column(Integer, nullable=False, server_default="480")
    water_target_ml: Mapped[int] = mapped_column(Integer, nullable=False, server_default="2000")
    exercise_target_minutes: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default="30"
    )
    study_target_minutes: Mapped[int] = mapped_column(Integer, nullable=False, server_default="120")
    enabled_modules: Mapped[list[str]] = mapped_column(
        ARRAY(Text),
        nullable=False,
        server_default=text("ARRAY['health','money','tasks','study','habits','mood','goals']"),
    )
    show_weight: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    onboarded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Added by migration 0003.
    gender: Mapped[str | None] = mapped_column(Text)
    birth_year: Mapped[int | None] = mapped_column(SmallInteger)
    height_cm: Mapped[Decimal | None] = mapped_column(Numeric(4, 1))
    created_at: Mapped[datetime] = created_at_col()
    updated_at: Mapped[datetime] = updated_at_col()
