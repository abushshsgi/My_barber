"""CONTENT_AI_MOCK_ONLY vs CONTENT_AI_FIXTURE_MODE — single source of truth."""

from __future__ import annotations

import os

from django.conf import settings


def synthetic_fixture_allowed() -> bool:
    """Fixture responses are allowed only in explicit test/CI or local DEBUG with mock-only."""
    if getattr(settings, "CONTENT_AI_FIXTURE_MODE", False):
        return True
    if not getattr(settings, "CONTENT_AI_MOCK_ONLY", True):
        return False
    if settings.DEBUG:
        return True
    if os.environ.get("MYSALOON_FORCE_SQLITE_TESTS", "").lower() in ("1", "true", "yes"):
        return True
    if os.environ.get("MYSALOON_QA_ISOLATED", "") == "1":
        return True
    return False


def mock_only_blocks_live_provider() -> bool:
    """Production mock-only without fixture exemption — block paid Gemini calls."""
    return bool(getattr(settings, "CONTENT_AI_MOCK_ONLY", True)) and not synthetic_fixture_allowed()