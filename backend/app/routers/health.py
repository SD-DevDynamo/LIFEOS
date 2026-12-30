import uuid

from fastapi import APIRouter

from app.deps import Auth, DbSession
from app.routers.params import Listing
from app.schemas.common import OkResponse
from app.schemas.health import (
    MoodCreate,
    MoodOut,
    MoodUpdate,
    SleepCreate,
    SleepOut,
    SleepUpdate,
    WaterCreate,
    WaterOut,
    WaterUpdate,
)
from app.services import health as svc

water = APIRouter(prefix="/api/water", tags=["water"])
sleep = APIRouter(prefix="/api/sleep", tags=["sleep"])
mood = APIRouter(prefix="/api/mood", tags=["mood"])


@water.get("", response_model=list[WaterOut])
def list_water(current: Auth, db: DbSession, params: Listing) -> list[WaterOut]:
    return svc.list_water(db, current.id, params)


@water.post("", response_model=WaterOut, status_code=201)
def add_water(body: WaterCreate, current: Auth, db: DbSession) -> WaterOut:
    return svc.add_water(db, current.id, body)


@water.patch("/{item_id}", response_model=WaterOut)
def update_water(item_id: uuid.UUID, body: WaterUpdate, current: Auth, db: DbSession) -> WaterOut:
    return svc.update_water(db, current.id, item_id, body)


@water.delete("/{item_id}", response_model=OkResponse)
def delete_water(item_id: uuid.UUID, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_water(db, current.id, item_id)
    return OkResponse()


@sleep.get("", response_model=list[SleepOut])
def list_sleep(current: Auth, db: DbSession, params: Listing) -> list[SleepOut]:
    return svc.list_sleep(db, current.id, params)


@sleep.post("", response_model=SleepOut, status_code=201)
def add_sleep(body: SleepCreate, current: Auth, db: DbSession) -> SleepOut:
    return svc.add_sleep(db, current.id, body)


@sleep.patch("/{item_id}", response_model=SleepOut)
def update_sleep(item_id: uuid.UUID, body: SleepUpdate, current: Auth, db: DbSession) -> SleepOut:
    return svc.update_sleep(db, current.id, item_id, body)


@sleep.delete("/{item_id}", response_model=OkResponse)
def delete_sleep(item_id: uuid.UUID, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_sleep(db, current.id, item_id)
    return OkResponse()


@mood.get("", response_model=list[MoodOut])
def list_mood(current: Auth, db: DbSession, params: Listing) -> list[MoodOut]:
    return svc.list_mood(db, current.id, params)


@mood.post("", response_model=MoodOut, status_code=201)
def add_mood(body: MoodCreate, current: Auth, db: DbSession) -> MoodOut:
    return svc.add_mood(db, current.id, body)


@mood.patch("/{item_id}", response_model=MoodOut)
def update_mood(item_id: uuid.UUID, body: MoodUpdate, current: Auth, db: DbSession) -> MoodOut:
    return svc.update_mood(db, current.id, item_id, body)


@mood.delete("/{item_id}", response_model=OkResponse)
def delete_mood(item_id: uuid.UUID, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_mood(db, current.id, item_id)
    return OkResponse()
