"""LifeOS API."""

import logging

from fastapi import FastAPI

from app.config import get_settings
from app.errors import install_error_handlers
from app.origin_check import OriginCheckMiddleware
from app.routers import auth, dashboard, habits, health, personal, profile, tasks, wellbeing
from app.schemas.common import ErrorResponse

settings = get_settings()

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

app = FastAPI(
    title="LifeOS API",
    version="0.1.0",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/openapi.json",
    responses={
        400: {"model": ErrorResponse},
        401: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        429: {"model": ErrorResponse},
    },
)

app.add_middleware(OriginCheckMiddleware)
install_error_handlers(app)

app.include_router(auth.router)
app.include_router(profile.router)
app.include_router(dashboard.router)
app.include_router(health.water)
app.include_router(health.sleep)
app.include_router(health.mood)
app.include_router(tasks.router)
app.include_router(habits.router)
app.include_router(wellbeing.stress)
app.include_router(wellbeing.reading)
app.include_router(personal.diary)
app.include_router(personal.cycle)
app.include_router(personal.gym)
app.include_router(personal.body)


@app.get("/api/health", tags=["meta"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}
