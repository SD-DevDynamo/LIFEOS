"""Reject state-changing requests that don't come from the LifeOS frontend."""

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.config import get_settings
from app.errors import error_body

UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


class OriginCheckMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        if request.method in UNSAFE_METHODS:
            expected = get_settings().frontend_origin.rstrip("/")
            origin = (request.headers.get("origin") or "").rstrip("/")
            if origin != expected:
                return JSONResponse(
                    error_body("bad_origin", "This request was blocked for your security."),
                    status_code=403,
                )
        return await call_next(request)
