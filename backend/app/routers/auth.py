import uuid

from fastapi import APIRouter, Request, Response

from app.config import get_settings
from app.deps import Auth, DbSession
from app.errors import AppError
from app.request_info import client_ip, user_agent
from app.schemas.auth import (
    AuthOptions,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    ResetPasswordRequest,
    SessionOut,
    SignupRequest,
)
from app.schemas.common import OkResponse
from app.schemas.profile import MeResponse
from app.services import auth as auth_service
from app.services import profile as profile_service

router = APIRouter(prefix="/api/auth", tags=["auth"])

FORGOT_MESSAGE = "If an account exists for that email, we've sent a link to reset the password."


def _set_cookie(response: Response, token: str, max_age: int) -> None:
    settings = get_settings()
    response.set_cookie(
        settings.session_cookie_name,
        token,
        max_age=max_age,
        path="/",
        httponly=True,
        samesite="lax",
        secure=settings.is_production,
    )


def _clear_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        settings.session_cookie_name,
        path="/",
        httponly=True,
        samesite="lax",
        secure=settings.is_production,
    )


@router.get("/options", response_model=AuthOptions)
def options() -> AuthOptions:
    return AuthOptions(password_reset_enabled=get_settings().password_reset_enabled)


@router.post("/signup", response_model=MeResponse, status_code=201)
def signup(body: SignupRequest, request: Request, response: Response, db: DbSession) -> MeResponse:
    user, profile, new = auth_service.signup(
        db,
        name=body.name,
        email=body.email,
        password=body.password,
        timezone=body.timezone,
        gender=body.gender,
        age=body.age,
        remember_me=body.remember_me,
        ip=client_ip(request),
        user_agent=user_agent(request),
    )
    _set_cookie(response, new.token, new.max_age_seconds)
    return profile_service.me_response(user, profile)


@router.post("/login", response_model=MeResponse)
def login(body: LoginRequest, request: Request, response: Response, db: DbSession) -> MeResponse:
    user, new = auth_service.login(
        db,
        email=body.email,
        password=body.password,
        remember_me=body.remember_me,
        ip=client_ip(request),
        user_agent=user_agent(request),
    )
    _set_cookie(response, new.token, new.max_age_seconds)
    return profile_service.me_response(user, profile_service.get_profile(db, user.id))


@router.post("/logout", response_model=OkResponse)
def logout(current: Auth, response: Response, db: DbSession) -> OkResponse:
    auth_service.revoke_session(db, current.session.id)
    db.commit()
    _clear_cookie(response)
    return OkResponse()


@router.post("/logout-all", response_model=OkResponse)
def logout_all(current: Auth, response: Response, db: DbSession) -> OkResponse:
    auth_service.revoke_all_sessions(db, current.id)
    db.commit()
    _clear_cookie(response)
    return OkResponse()


@router.post("/change-password", response_model=OkResponse)
def change_password(body: ChangePasswordRequest, current: Auth, db: DbSession) -> OkResponse:
    auth_service.change_password(
        db, current.user, current.session.id, body.current_password, body.new_password
    )
    return OkResponse()


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(body: ForgotPasswordRequest, db: DbSession) -> MessageResponse:
    if not get_settings().password_reset_enabled:
        raise AppError(404, "not_found", "Password reset is not available.")
    auth_service.request_password_reset(db, body.email)
    return MessageResponse(message=FORGOT_MESSAGE)


@router.post("/reset-password", response_model=OkResponse)
def reset_password(body: ResetPasswordRequest, response: Response, db: DbSession) -> OkResponse:
    auth_service.reset_password(db, body.token, body.new_password)
    _clear_cookie(response)
    return OkResponse()


@router.get("/me", response_model=MeResponse)
def me(current: Auth, db: DbSession) -> MeResponse:
    return profile_service.me_response(current.user, profile_service.get_profile(db, current.id))


@router.get("/sessions", response_model=list[SessionOut])
def sessions(current: Auth, db: DbSession) -> list[SessionOut]:
    return [
        SessionOut(
            id=s.id,
            user_agent=s.user_agent,
            ip_address=str(s.ip_address) if s.ip_address is not None else None,
            created_at=s.created_at,
            last_used_at=s.last_used_at,
            expires_at=s.expires_at,
            current=s.id == current.session.id,
        )
        for s in auth_service.list_sessions(db, current.id)
    ]


@router.delete("/sessions/{session_id}", response_model=OkResponse)
def delete_session(
    session_id: uuid.UUID, current: Auth, response: Response, db: DbSession
) -> OkResponse:
    auth_service.revoke_own_session(db, current.id, session_id)
    if session_id == current.session.id:
        _clear_cookie(response)
    return OkResponse()
