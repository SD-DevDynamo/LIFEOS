"""Client IP and user agent, trusting forwarded headers only from our own proxy."""

import hmac
import ipaddress

from fastapi import Request

from app.config import get_settings

PROXY_SECRET_HEADER = "x-lifeos-proxy"


def _valid_ip(value: str) -> str | None:
    try:
        return str(ipaddress.ip_address(value.strip()))
    except ValueError:
        return None


def client_ip(request: Request) -> str | None:
    secret = get_settings().proxy_secret
    sent = request.headers.get(PROXY_SECRET_HEADER, "")
    if secret and hmac.compare_digest(sent.encode(), secret.encode()):
        forwarded = request.headers.get("x-forwarded-for", "")
        # The proxy sets the first entry to the real client address.
        first = forwarded.split(",")[0] if forwarded else ""
        ip = _valid_ip(first)
        if ip:
            return ip
    if request.client and request.client.host:
        return _valid_ip(request.client.host)
    return None


def user_agent(request: Request) -> str | None:
    ua = request.headers.get("user-agent")
    return ua[:512] if ua else None
