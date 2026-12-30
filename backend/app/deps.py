"""Shared FastAPI dependencies."""

from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.errors import AppError
from app.models import User, UserSession
from app.services import auth as auth_service

DbSession = Annotated[Session, Depends(get_db)]


@dataclass
class CurrentUser:
    user: User
    session: UserSession

    @property
    def id(self):  # type: ignore[no-untyped-def]
        return self.user.id


def get_current_user(request: Request, db: DbSession) -> CurrentUser:
    """The single gate for every logged-in route. Never trust a user_id from the browser."""
    token = request.cookies.get(get_settings().session_cookie_name)
    found = auth_service.session_from_token(db, token) if token else None
    if found is None:
        raise AppError(401, "not_authenticated", "Please log in to continue.")
    session, user = found
    return CurrentUser(user=user, session=session)


Auth = Annotated[CurrentUser, Depends(get_current_user)]
