"""Privacy-preserving security events. Never pass passwords, OTPs, or tokens."""

from __future__ import annotations

import logging

logger = logging.getLogger("mysaloon.security")

_FORBIDDEN = {
    "password",
    "old_password",
    "new_password",
    "code",
    "otp",
    "token",
    "access",
    "refresh",
    "authorization",
    "secret",
}


def security_event(event: str, **fields: object) -> None:
    safe = {key: value for key, value in fields.items() if key not in _FORBIDDEN}
    logger.info("security_event=%s %s", event, safe)
