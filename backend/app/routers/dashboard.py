from fastapi import APIRouter

from app.deps import Auth, DbSession
from app.schemas.dashboard import DashboardOut
from app.services import dashboard as svc

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("", response_model=DashboardOut)
def dashboard(current: Auth, db: DbSession) -> DashboardOut:
    return svc.dashboard(db, current.id)
