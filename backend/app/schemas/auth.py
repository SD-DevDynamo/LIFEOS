import uuid
from datetime import datetime
from typing import Annotated

from pydantic import EmailStr, Field, field_validator

from app.schemas.common import ApiModel, ShortText
from app.schemas.profile import Age, Gender, check_timezone
from app.security import MAX_PASSWORD_LENGTH

Password = Annotated[str, Field(min_length=1, max_length=MAX_PASSWORD_LENGTH)]


def _lower_email(v: str) -> str:
    return v.strip().lower()


class SignupRequest(ApiModel):
    name: ShortText
    email: EmailStr = Field(max_length=254)
    password: Password
    timezone: str | None = None
    remember_me: bool = False
    gender: Gender
    age: Age

    _email = field_validator("email")(_lower_email)

    @field_validator("timezone")
    @classmethod
    def _tz(cls, v: str | None) -> str | None:
        return None if v is None else check_timezone(v)


class LoginRequest(ApiModel):
    # Plain string: a malformed email gets the same generic message as a wrong one.
    email: Annotated[str, Field(min_length=1, max_length=254)]
    password: Password
    remember_me: bool = False

    _email = field_validator("email")(_lower_email)


class ChangePasswordRequest(ApiModel):
    current_password: Password
    new_password: Password


class ForgotPasswordRequest(ApiModel):
    email: Annotated[str, Field(min_length=1, max_length=254)]

    _email = field_validator("email")(_lower_email)


class ResetPasswordRequest(ApiModel):
    token: Annotated[str, Field(min_length=10, max_length=200)]
    new_password: Password


class SessionOut(ApiModel):
    id: uuid.UUID
    user_agent: str | None
    ip_address: str | None
    created_at: datetime
    last_used_at: datetime
    expires_at: datetime
    current: bool


class AuthOptions(ApiModel):
    password_reset_enabled: bool


class MessageResponse(ApiModel):
    message: str
