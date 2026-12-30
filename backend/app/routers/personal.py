import uuid
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Query

from app.deps import Auth, DbSession
from app.routers.params import Listing
from app.schemas.common import OkResponse
from app.schemas.personal import (
    BmiOut,
    DiaryCreate,
    DiaryOut,
    DiaryUpdate,
    ExerciseStat,
    PeriodCreate,
    PeriodUpdate,
    PersonCreate,
    PersonOut,
    PersonUpdate,
    WeightOut,
    WeightSet,
    WorkoutCreate,
    WorkoutOut,
    WorkoutUpdate,
)
from app.services import personal as svc

diary = APIRouter(prefix="/api/diary", tags=["diary"])
cycle = APIRouter(prefix="/api/cycle", tags=["cycle"])
gym = APIRouter(prefix="/api/workouts", tags=["gym"])
body = APIRouter(tags=["body"])


@diary.get("", response_model=list[DiaryOut])
def list_diary(
    current: Auth,
    db: DbSession,
    params: Listing,
    q: Annotated[str | None, Query(max_length=100)] = None,
) -> list[DiaryOut]:
    return svc.list_diary(db, current.id, params, q)


@diary.post("", response_model=DiaryOut, status_code=201)
def add_diary(data: DiaryCreate, current: Auth, db: DbSession) -> DiaryOut:
    return svc.add_diary(db, current.id, data)


@diary.patch("/{item_id}", response_model=DiaryOut)
def update_diary(item_id: uuid.UUID, data: DiaryUpdate, current: Auth, db: DbSession) -> DiaryOut:
    return svc.update_diary(db, current.id, item_id, data)


@diary.delete("/{item_id}", response_model=OkResponse)
def delete_diary(item_id: uuid.UUID, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_diary(db, current.id, item_id)
    return OkResponse()


@cycle.get("", response_model=list[PersonOut])
def list_people(current: Auth, db: DbSession) -> list[PersonOut]:
    return svc.list_people(db, current.id)


@cycle.post("/people", response_model=PersonOut, status_code=201)
def add_person(data: PersonCreate, current: Auth, db: DbSession) -> PersonOut:
    return svc.add_person(db, current.id, data)


@cycle.patch("/people/{person_id}", response_model=PersonOut)
def update_person(
    person_id: uuid.UUID, data: PersonUpdate, current: Auth, db: DbSession
) -> PersonOut:
    return svc.update_person(db, current.id, person_id, data)


@cycle.delete("/people/{person_id}", response_model=OkResponse)
def delete_person(person_id: uuid.UUID, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_person(db, current.id, person_id)
    return OkResponse()


@cycle.post("/people/{person_id}/periods", response_model=PersonOut, status_code=201)
def add_period(person_id: uuid.UUID, data: PeriodCreate, current: Auth, db: DbSession) -> PersonOut:
    return svc.add_period(db, current.id, person_id, data)


@cycle.patch("/periods/{period_id}", response_model=PersonOut)
def update_period(
    period_id: uuid.UUID, data: PeriodUpdate, current: Auth, db: DbSession
) -> PersonOut:
    return svc.update_period(db, current.id, period_id, data)


@cycle.delete("/periods/{period_id}", response_model=OkResponse)
def delete_period(period_id: uuid.UUID, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_period(db, current.id, period_id)
    return OkResponse()


@gym.get("", response_model=list[WorkoutOut])
def list_workouts(current: Auth, db: DbSession, params: Listing) -> list[WorkoutOut]:
    return svc.list_workouts(db, current.id, params)


@gym.get("/exercises", response_model=list[ExerciseStat])
def exercises(current: Auth, db: DbSession) -> list[ExerciseStat]:
    return svc.exercise_stats(db, current.id)


@gym.post("", response_model=WorkoutOut, status_code=201)
def add_workout(data: WorkoutCreate, current: Auth, db: DbSession) -> WorkoutOut:
    return svc.add_workout(db, current.id, data)


@gym.patch("/{workout_id}", response_model=WorkoutOut)
def update_workout(
    workout_id: uuid.UUID, data: WorkoutUpdate, current: Auth, db: DbSession
) -> WorkoutOut:
    return svc.update_workout(db, current.id, workout_id, data)


@gym.delete("/{workout_id}", response_model=OkResponse)
def delete_workout(workout_id: uuid.UUID, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_workout(db, current.id, workout_id)
    return OkResponse()


@body.get("/api/weight", response_model=list[WeightOut])
def list_weight(current: Auth, db: DbSession, params: Listing) -> list[WeightOut]:
    return svc.list_weight(db, current.id, params)


@body.post("/api/weight", response_model=WeightOut, status_code=201)
def set_weight(data: WeightSet, current: Auth, db: DbSession) -> WeightOut:
    return svc.set_weight(db, current.id, data)


@body.delete("/api/weight/{item_id}", response_model=OkResponse)
def delete_weight(item_id: uuid.UUID, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_weight(db, current.id, item_id)
    return OkResponse()


@body.get("/api/bmi", response_model=BmiOut)
def get_bmi(
    _: Auth,
    weight_kg: Annotated[Decimal, Query(gt=0, lt=1000)],
    height_cm: Annotated[Decimal, Query(ge=50, le=272)],
) -> BmiOut:
    return svc.bmi_for(weight_kg, height_cm)
