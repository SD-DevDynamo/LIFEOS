import uuid
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.errors import not_found
from app.models import Profile, User
from app.schemas.profile import MeResponse, ProfileOut, ProfileUpdate, Targets, UserOut


def get_profile(db: Session, user_id: uuid.UUID) -> Profile:
    profile = db.get(Profile, user_id)
    if profile is None:
        raise not_found("Profile")
    return profile


def profile_out(p: Profile) -> ProfileOut:
    return ProfileOut(
        name=p.name,
        timezone=p.timezone,
        currency=p.currency,
        theme=p.theme,
        enabled_modules=p.enabled_modules,
        show_weight=p.show_weight,
        targets=Targets(
            sleep_minutes=p.sleep_target_minutes,
            water_ml=p.water_target_ml,
            exercise_minutes=p.exercise_target_minutes,
            study_minutes=p.study_target_minutes,
        ),
        onboarded=p.onboarded_at is not None,
        gender=p.gender,
        age=age_from_birth_year(p.birth_year),
        height_cm=p.height_cm,
    )


def age_from_birth_year(birth_year: int | None) -> int | None:
    # Only the year is stored, so this can be one year high before the birthday.
    return None if birth_year is None else datetime.now(UTC).year - birth_year


def birth_year_from_age(age: int) -> int:
    return datetime.now(UTC).year - age


def me_response(user: User, profile: Profile) -> MeResponse:
    return MeResponse(user=UserOut(id=user.id, email=user.email), profile=profile_out(profile))


def update_profile(db: Session, user_id: uuid.UUID, data: ProfileUpdate) -> Profile:
    p = get_profile(db, user_id)
    fields = data.model_dump(exclude_unset=True, exclude_none=True)
    for key in (
        "name",
        "timezone",
        "currency",
        "theme",
        "enabled_modules",
        "show_weight",
        "gender",
        "height_cm",
    ):
        if key in fields:
            setattr(p, key, fields[key])
    if data.age is not None:
        p.birth_year = birth_year_from_age(data.age)
    if data.targets is not None:
        t = data.targets
        if t.sleep_minutes is not None:
            p.sleep_target_minutes = t.sleep_minutes
        if t.water_ml is not None:
            p.water_target_ml = t.water_ml
        if t.exercise_minutes is not None:
            p.exercise_target_minutes = t.exercise_minutes
        if t.study_minutes is not None:
            p.study_target_minutes = t.study_minutes
    if data.onboarded and p.onboarded_at is None:
        p.onboarded_at = datetime.now(UTC)
    db.commit()
    db.refresh(p)
    return p
