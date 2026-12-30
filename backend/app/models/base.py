from datetime import datetime

from sqlalchemy import DateTime, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    """The schema is owned by database/schema.sql (migration 0001).

    Models mirror it so the ORM can read and write; they are never used to
    create tables.
    """


def created_at_col() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


def updated_at_col() -> Mapped[datetime]:
    # The set_updated_at trigger keeps this current on UPDATE.
    return mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        server_onupdate=func.now(),
    )
