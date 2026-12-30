import uuid
from typing import Annotated

from fastapi import APIRouter, Query

from app.deps import Auth, DbSession
from app.schemas.common import OkResponse
from app.schemas.tasks import CompleteResult, TaskCreate, TaskOut, TaskUpdate, TaskView
from app.services import tasks as svc

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


@router.get("", response_model=list[TaskOut])
def list_tasks(
    current: Auth,
    db: DbSession,
    view: TaskView = "today",
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[TaskOut]:
    return svc.list_tasks(db, current.id, view, limit, offset)


@router.post("", response_model=TaskOut, status_code=201)
def create_task(body: TaskCreate, current: Auth, db: DbSession) -> TaskOut:
    return svc.create_task(db, current.id, body)


@router.get("/{task_id}", response_model=TaskOut)
def get_task(task_id: uuid.UUID, current: Auth, db: DbSession) -> TaskOut:
    return svc.get_task(db, current.id, task_id)


@router.patch("/{task_id}", response_model=TaskOut)
def update_task(task_id: uuid.UUID, body: TaskUpdate, current: Auth, db: DbSession) -> TaskOut:
    return svc.update_task(db, current.id, task_id, body)


@router.delete("/{task_id}", response_model=OkResponse)
def delete_task(task_id: uuid.UUID, current: Auth, db: DbSession) -> OkResponse:
    svc.delete_task(db, current.id, task_id)
    return OkResponse()


@router.post("/{task_id}/complete", response_model=CompleteResult)
def complete_task(task_id: uuid.UUID, current: Auth, db: DbSession) -> CompleteResult:
    return svc.complete_task(db, current.id, task_id)
