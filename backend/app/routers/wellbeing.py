import uuid

from fastapi import APIRouter

from app.deps import Auth, DbSession
from app.routers.params import Listing
from app.schemas.common import OkResponse
from app.schemas.wellbeing import (
    Book,
    BookmarkCreate,
    BookmarkOut,
    ProgressOut,
    ProgressSet,
    ReadingOut,
    StressCreate,
    StressForm,
    StressKind,
    StressOut,
)
from app.services import wellbeing as svc

stress = APIRouter(prefix="/api/stress", tags=["stress"])
reading = APIRouter(prefix="/api/reading", tags=["reading"])


@stress.get("/forms", response_model=list[StressForm])
def stress_forms(_: Auth) -> list[StressForm]:
    return svc.forms()


@stress.get("", response_model=list[StressOut])
def list_stress(
    current: Auth, db: DbSession, params: Listing, kind: StressKind | None = None
) -> list[StressOut]:
    return svc.list_stress(db, current.id, params, kind)


@stress.post("", response_model=StressOut, status_code=201)
def save_stress(body: StressCreate, current: Auth, db: DbSession) -> StressOut:
    return svc.save_stress(db, current.id, body)


@stress.delete("/{item_id}", response_model=OkResponse)
def delete_stress(item_id: uuid.UUID, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_stress(db, current.id, item_id)
    return OkResponse()


@reading.get("", response_model=ReadingOut)
def get_reading(current: Auth, db: DbSession) -> ReadingOut:
    return svc.reading(db, current.id)


@reading.put("/{book}/progress", response_model=ProgressOut)
def set_progress(book: Book, body: ProgressSet, current: Auth, db: DbSession) -> ProgressOut:
    return svc.set_progress(db, current.id, book, body.position)


@reading.post("/{book}/bookmarks", response_model=BookmarkOut, status_code=201)
def add_bookmark(book: Book, body: BookmarkCreate, current: Auth, db: DbSession) -> BookmarkOut:
    return svc.add_bookmark(db, current.id, book, body)


@reading.delete("/bookmarks/{bookmark_id}", response_model=OkResponse)
def delete_bookmark(bookmark_id: uuid.UUID, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_bookmark(db, current.id, bookmark_id)
    return OkResponse()
