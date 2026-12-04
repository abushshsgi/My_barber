"""Extended readiness probe — internal use; keep health/ lightweight for load balancers."""

from __future__ import annotations

from typing import Any

from django.db import connection

from config.redis_health import redis_health_payload


def readiness_payload() -> dict[str, Any]:
    redis = redis_health_payload()
    db_ok = False
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            db_ok = cursor.fetchone()[0] == 1
    except Exception:
        db_ok = False

    ready = bool(redis.get("ok", True)) and db_ok
    return {
        "ready": ready,
        "database": {"ok": db_ok},
        "redis": redis,
    }