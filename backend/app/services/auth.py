"""Sign up, login, sessions and password changes."""

import logging
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.errors import AppError, not_found
from app.models import Category, LoginAttempt, PasswordResetToken, Profile, User, UserSession
from app.models.money import DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES
from app.models.profile import ALL_MODULES
from app.security import (
    dummy_hash,
    hash_password,
    hash_token,
    needs_rehash,
    new_token,
    password_problem,
    verify_password,
)
from app.services import mailer
from app.services.habits import add_default_habits
from app.services.profile import birth_year_from_age
from app.timeutil import today_in

log = logging.getLogger("lifeos.auth")

LOCKOUT_WINDOW = timedelta(minutes=15)
MAX_FAILURES_PER_EMAIL_IP = 5
MAX_FAILURES_PER_IP = 30
ATTEMPT_RETENTION = timedelta(days=30)
LAST_USED_RESOLUTION = timedelta(minutes=5)

WRONG_LOGIN = "Email or password is incorrect"
DEFAULT_TIMEZONE = "Asia/Kolkata"  # same as the schema default


def now() -> datetime:
    return datetime.now(UTC)


@dataclass
class NewSession:
    token: str
    session: UserSession
    max_age_seconds: int


# ---------- sessions ----------


def create_session(
    db: Session, user: User, *, remember_me: bool, ip: str | None, user_agent: str | None
) -> NewSession:
    settings = get_settings()
    days = settings.session_days_remember if remember_me else settings.session_days
    token = new_token()
    session = UserSession(
        user_id=user.id,
        token_hash=hash_token(token),
        user_agent=user_agent,
        ip_address=ip,
        expires_at=now() + timedelta(days=days),
    )
    db.add(session)
    db.flush()
    return NewSession(token=token, session=session, max_age_seconds=days * 86400)


def session_from_token(db: Session, token: str) -> tuple[UserSession, User] | None:
    row = db.execute(
        select(UserSession, User)
        .join(User, User.id == UserSession.user_id)
        .where(
            UserSession.token_hash == hash_token(token),
            UserSession.revoked_at.is_(None),
            UserSession.expires_at > func.now(),
            User.is_active.is_(True),
        )
    ).first()
    if row is None:
        return None
    session, user = row
    if now() - session.last_used_at > LAST_USED_RESOLUTION:
        session.last_used_at = now()
        db.commit()
    return session, user


def revoke_session(db: Session, session_id: uuid.UUID) -> None:
    db.execute(
        update(UserSession)
        .where(UserSession.id == session_id, UserSession.revoked_at.is_(None))
        .values(revoked_at=func.now())
    )


def revoke_all_sessions(
    db: Session, user_id: uuid.UUID, *, except_id: uuid.UUID | None = None
) -> None:
    stmt = update(UserSession).where(
        UserSession.user_id == user_id, UserSession.revoked_at.is_(None)
    )
    if except_id is not None:
        stmt = stmt.where(UserSession.id != except_id)
    db.execute(stmt.values(revoked_at=func.now()))


def list_sessions(db: Session, user_id: uuid.UUID) -> list[UserSession]:
    return list(
        db.scalars(
            select(UserSession)
            .where(
                UserSession.user_id == user_id,
                UserSession.revoked_at.is_(None),
                UserSession.expires_at > func.now(),
            )
            .order_by(UserSession.last_used_at.desc())
        )
    )


def revoke_own_session(db: Session, user_id: uuid.UUID, session_id: uuid.UUID) -> None:
    session = db.scalar(
        select(UserSession).where(
            UserSession.id == session_id,
            UserSession.user_id == user_id,
            UserSession.revoked_at.is_(None),
        )
    )
    if session is None:
        raise not_found("Session")
    session.revoked_at = now()
    db.commit()


# ---------- sign up ----------


def signup(
    db: Session,
    *,
    name: str,
    email: str,
    password: str,
    timezone: str | None,
    gender: str,
    age: int,
    remember_me: bool,
    ip: str | None,
    user_agent: str | None,
) -> tuple[User, Profile, NewSession]:
    problem = password_problem(password, email)
    if problem:
        raise AppError(422, "validation_error", problem, {"password": problem})

    user = User(email=email, password_hash=hash_password(password))
    try:
        # User, profile and default categories are created in one transaction.
        db.add(user)
        db.flush()
        profile = Profile(
            user_id=user.id,
            name=name,
            enabled_modules=list(ALL_MODULES),
            gender=gender,
            birth_year=birth_year_from_age(age),
            timezone=timezone or DEFAULT_TIMEZONE,
        )
        db.add(profile)
        add_default_habits(db, user.id, today_in(profile.timezone))
        db.add_all(
            [Category(user_id=user.id, name=n, kind="expense") for n in DEFAULT_EXPENSE_CATEGORIES]
            + [Category(user_id=user.id, name=n, kind="income") for n in DEFAULT_INCOME_CATEGORIES]
        )
        user.last_login_at = now()
        new = create_session(db, user, remember_me=remember_me, ip=ip, user_agent=user_agent)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if "users_email_key" in str(exc.orig):
            msg = "An account with this email already exists. Try logging in."
            raise AppError(409, "email_taken", msg, {"email": msg}) from None
        raise
    db.refresh(profile)
    return user, profile, new


# ---------- login ----------


def _check_lockout(db: Session, email: str, ip: str | None) -> None:
    since = now() - LOCKOUT_WINDOW
    base = (
        select(func.count())
        .select_from(LoginAttempt)
        .where(LoginAttempt.success.is_(False), LoginAttempt.attempted_at > since)
    )
    pair_failures = db.scalar(
        base.where(
            LoginAttempt.email == email,
            LoginAttempt.ip_address == ip if ip else LoginAttempt.ip_address.is_(None),
        )
    )
    ip_failures = db.scalar(base.where(LoginAttempt.ip_address == ip)) if ip else 0
    if (pair_failures or 0) >= MAX_FAILURES_PER_EMAIL_IP or (
        ip_failures or 0
    ) >= MAX_FAILURES_PER_IP:
        raise AppError(
            429,
            "too_many_attempts",
            "Too many attempts. Please wait 15 minutes and try again.",
            headers={"Retry-After": str(int(LOCKOUT_WINDOW.total_seconds()))},
        )


def login(
    db: Session,
    *,
    email: str,
    password: str,
    remember_me: bool,
    ip: str | None,
    user_agent: str | None,
) -> tuple[User, NewSession]:
    _check_lockout(db, email, ip)

    user = db.scalar(select(User).where(User.email == email))
    if user is None or not user.is_active:
        verify_password(dummy_hash(), password)
        ok = False
    else:
        ok = verify_password(user.password_hash, password)

    db.add(LoginAttempt(email=email, ip_address=ip, success=ok))
    if not ok or user is None:
        db.commit()
        raise AppError(401, "invalid_credentials", WRONG_LOGIN)

    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(password)
    user.last_login_at = now()

    # Clean-up: this user's expired sessions and everyone's old login attempts.
    db.execute(
        delete(UserSession).where(
            UserSession.user_id == user.id, UserSession.expires_at <= func.now()
        )
    )
    db.execute(delete(LoginAttempt).where(LoginAttempt.attempted_at < now() - ATTEMPT_RETENTION))

    new = create_session(db, user, remember_me=remember_me, ip=ip, user_agent=user_agent)
    db.commit()
    return user, new


# ---------- passwords ----------


def change_password(
    db: Session, user: User, current_session_id: uuid.UUID, current_password: str, new_password: str
) -> None:
    if not verify_password(user.password_hash, current_password):
        msg = "Your current password is incorrect."
        raise AppError(400, "wrong_password", msg, {"current_password": msg})
    problem = password_problem(new_password, user.email)
    if problem:
        raise AppError(422, "validation_error", problem, {"new_password": problem})
    user.password_hash = hash_password(new_password)
    revoke_all_sessions(db, user.id, except_id=current_session_id)
    db.commit()


def request_password_reset(db: Session, email: str) -> None:
    """Always behaves the same from the outside, whether or not the email exists."""
    settings = get_settings()
    user = db.scalar(select(User).where(User.email == email, User.is_active.is_(True)))
    if user is None:
        return
    token = new_token()
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=hash_token(token),
            expires_at=now() + timedelta(minutes=settings.reset_token_minutes),
        )
    )
    db.commit()
    link = f"{settings.frontend_origin.rstrip('/')}/reset-password?token={token}"
    mailer.send_password_reset(user.email, link)


def reset_password(db: Session, token: str, new_password: str) -> None:
    invalid = AppError(
        400, "invalid_token", "This reset link is invalid or has expired. Please request a new one."
    )
    row = db.scalar(
        select(PasswordResetToken)
        .where(
            PasswordResetToken.token_hash == hash_token(token),
            PasswordResetToken.used_at.is_(None),
            PasswordResetToken.expires_at > func.now(),
        )
        .with_for_update()
    )
    if row is None:
        raise invalid
    user = db.get(User, row.user_id)
    if user is None or not user.is_active:
        raise invalid
    problem = password_problem(new_password, user.email)
    if problem:
        raise AppError(422, "validation_error", problem, {"new_password": problem})

    row.used_at = now()
    user.password_hash = hash_password(new_password)
    revoke_all_sessions(db, user.id)
    # Any other outstanding links for this user stop working too.
    db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .values(used_at=func.now())
    )
    db.commit()
