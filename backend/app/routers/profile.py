from fastapi import APIRouter

from app.deps import Auth, DbSession
from app.schemas.profile import ProfileOut, ProfileUpdate
from app.services import profile as profile_service

router = APIRouter(prefix="/api/profile", tags=["profile"])


@router.get("", response_model=ProfileOut)
def get_profile(current: Auth, db: DbSession) -> ProfileOut:
    return profile_service.profile_out(profile_service.get_profile(db, current.id))


@router.patch("", response_model=ProfileOut)
def update_profile(body: ProfileUpdate, current: Auth, db: DbSession) -> ProfileOut:
    return profile_service.profile_out(profile_service.update_profile(db, current.id, body))
