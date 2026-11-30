#!/usr/bin/env python
"""Isolated Redis reconnect probe after grant write (synthetic paths only)."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

ISOLATED = os.environ.get(
    "PRIVATE_MEDIA_REDIS_ACCEPTANCE_URL", "redis://127.0.0.1:6381/15"
)


def main() -> int:
    os.environ["REDIS_URL"] = ISOLATED
    os.environ["PRIVATE_MEDIA_REDIS_ACCEPTANCE_URL"] = ISOLATED
    os.environ["REDIS_RESP2"] = "1"
    os.environ["MYSALOON_FORCE_SQLITE_TESTS"] = "1"
    os.environ.setdefault("DJANGO_SECRET_KEY", "redis-acceptance-private-media-key")
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

    import django

    django.setup()

    import redis
    from django.core.cache import cache
    from media_store.private_signing import (
        _has_private_media_grant,
        record_private_media_grant,
    )

    rel = "ai-style/tryon-results/2026/11/synthetic-reconnect.jpg"
    uid = 8802
    record_private_media_grant(rel=rel, user_id=uid)
    after_grant = _has_private_media_grant(rel=rel, user_id=uid)
    cache_client = getattr(cache, "_cache", None)
    if cache_client is not None and hasattr(cache_client, "disconnect"):
        cache_client.disconnect()
    after_cache_disc = _has_private_media_grant(rel=rel, user_id=uid)
    r = redis.from_url(ISOLATED, socket_connect_timeout=2, protocol=2)
    r.connection_pool.disconnect()
    after_redis_disc = _has_private_media_grant(rel=rel, user_id=uid)

    out = {
        "redis_url": ISOLATED,
        "reconnect_pass": bool(
            after_grant and after_cache_disc and after_redis_disc
        ),
        "steps": {
            "after_grant": after_grant,
            "after_cache_pool_disc": after_cache_disc,
            "after_redis_py_disc": after_redis_disc,
        },
    }
    print(json.dumps(out, indent=2))
    return 0 if out["reconnect_pass"] else 1


if __name__ == "__main__":
    raise SystemExit(main())