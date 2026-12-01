"""Shared retry/timeout hints — providers keep their own HTTP clients."""

from __future__ import annotations

from django.conf import settings


def tryon_timeout_sec() -> int:
    return int(getattr(settings, "RUNWARE_TRYON_TIMEOUT_SEC", 120) or 120)


def gemini_timeout_sec() -> int:
    return int(getattr(settings, "CONTENT_AI_JOB_TIMEOUT_SEC", 90) or 90)


def max_provider_retries(feature_key: str) -> int:
    if feature_key == "tryon":
        return 0
    return 1