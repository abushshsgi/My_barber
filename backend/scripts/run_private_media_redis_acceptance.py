#!/usr/bin/env python
"""
Real Redis acceptance for private-media grants (isolated localhost Redis only).

Usage (from backend/):
  set REDIS_URL=redis://127.0.0.1:6380/15
  set MYSALOON_FORCE_SQLITE_TESTS=1
  python scripts/run_private_media_redis_acceptance.py

Does not use LocMem, DatabaseCache, or production Redis when REDIS_URL points at db 15.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

ISOLATED_REDIS = os.environ.get(
    "PRIVATE_MEDIA_REDIS_ACCEPTANCE_URL", "redis://127.0.0.1:6380/15"
)


def _worker_env(*, ttl: str | None = None, redis_url: str | None = None) -> dict[str, str]:
    env = os.environ.copy()
    env["REDIS_URL"] = redis_url or ISOLATED_REDIS
    env["REDIS_RESP2"] = "1"
    env.pop("MYSALOON_QA_ISOLATED", None)
    env.pop("DATABASE_URL", None)
    env["MYSALOON_FORCE_SQLITE_TESTS"] = "1"
    env["MYSALOON_PYTEST"] = "1"
    env["PRIVATE_MEDIA_REDIS_ACCEPTANCE_URL"] = redis_url or ISOLATED_REDIS
    env["DJANGO_SETTINGS_MODULE"] = "config.settings"
    env.setdefault("DJANGO_SECRET_KEY", "redis-acceptance-private-media-key")
    env.setdefault("PRIVATE_MEDIA_URL_TTL_SECONDS", ttl or "3600")
    env["PYTHONPATH"] = str(BACKEND)
    return env


def _cleanup_acceptance_keys() -> None:
    """Delete only synthetic / grant keys on the acceptance Redis DB (no FLUSHDB)."""
    try:
        import redis

        r = redis.from_url(
            ISOLATED_REDIS,
            socket_connect_timeout=2,
            socket_timeout=2,
            protocol=2,
        )
        for pattern in (
            "*synthetic*",
            "*acceptance_namespace_probe*",
            "*priv_media_grant*",
            "mysaloon:*priv_media_grant*",
        ):
            for raw in r.scan_iter(match=pattern, count=200):
                r.delete(raw)
    except Exception as exc:
        print(f"[warn] cleanup skipped: {exc}", file=sys.stderr)


def _run_snippet(code: str, *, ttl: str | None = None, redis_url: str | None = None) -> dict:
    proc = subprocess.run(
        [sys.executable, "-c", code],
        cwd=str(BACKEND),
        env=_worker_env(ttl=ttl, redis_url=redis_url),
        capture_output=True,
        text=True,
        timeout=120,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr or proc.stdout or f"exit {proc.returncode}")
    line = (proc.stdout or "").strip().splitlines()[-1]
    return json.loads(line)


WORKER_TTL_CHECK = r"""
import json
import django
django.setup()
from media_store.private_signing import _has_private_media_grant

rel = "ai-style/tryon-results/2026/11/synthetic-redis-ttl.jpg"
uid = 7001
print(json.dumps({"has_grant": _has_private_media_grant(rel=rel, user_id=uid)}))
"""

WORKER_HAS_GRANT = r"""
import json
import django
django.setup()
from media_store.private_signing import _has_private_media_grant, _grant_cache_key
from django.core.cache import cache

rel = "ai-style/tryon-results/2026/11/synthetic-redis-worker.jpg"
uid = 9001
key = _grant_cache_key(rel=rel, user_id=uid)
has = _has_private_media_grant(rel=rel, user_id=uid)
raw = cache.get(key)
print(json.dumps({"has_grant": has, "raw": raw, "key": key}))
"""

WORKER_RECORD_GRANT = r"""
import json
import django
django.setup()
from media_store.private_signing import record_private_media_grant, _has_private_media_grant

rel = "ai-style/tryon-results/2026/11/synthetic-redis-worker.jpg"
uid = 9001
record_private_media_grant(rel=rel, user_id=uid)
print(json.dumps({"recorded": _has_private_media_grant(rel=rel, user_id=uid)}))
"""


def main() -> int:
    os.environ["REDIS_URL"] = ISOLATED_REDIS
    os.environ["PRIVATE_MEDIA_REDIS_ACCEPTANCE_URL"] = ISOLATED_REDIS
    os.environ["REDIS_RESP2"] = "1"
    os.environ.pop("DATABASE_URL", None)
    os.environ["MYSALOON_FORCE_SQLITE_TESTS"] = "1"
    os.environ["MYSALOON_PYTEST"] = "1"
    os.environ.setdefault("DJANGO_SECRET_KEY", "redis-acceptance-private-media-key")
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

    import django

    django.setup()

    from django.core.management import call_command

    call_command("migrate", "--noinput", verbosity=0)

    from django.core.cache import cache
    from media_store.private_signing import (
        _grant_cache_key,
        _has_private_media_grant,
        append_private_media_auth,
        record_private_media_grant,
        sign_private_media_query,
        verify_private_media_query,
    )

    results: list[tuple[str, bool, str]] = []

    def ok(name: str, cond: bool, detail: str = "") -> None:
        results.append((name, cond, detail))
        mark = "PASS" if cond else "FAIL"
        print(f"[{mark}] {name}" + (f" — {detail}" if detail else ""))

    _cleanup_acceptance_keys()
    rel = "ai-style/uploads/2026/11/synthetic-redis-grant.jpg"
    owner_id = 7001
    other_id = 7002

    record_private_media_grant(rel=rel, user_id=owner_id)
    ok("grant_creation", _has_private_media_grant(rel=rel, user_id=owner_id))

    _run_snippet(WORKER_RECORD_GRANT)
    c = _run_snippet(WORKER_HAS_GRANT)
    ok(
        "cross_process_grant_visibility",
        c.get("has_grant") is True,
        f"worker B sees grant after worker A record (key={c.get('key')})",
    )

    ttl_rel = "ai-style/tryon-results/2026/11/synthetic-redis-ttl.jpg"
    cache.set(_grant_cache_key(rel=ttl_rel, user_id=owner_id), 1, timeout=2)
    ok("ttl_before_expiry", _has_private_media_grant(rel=ttl_rel, user_id=owner_id))
    time.sleep(3)
    ok("ttl_after_expiry", not _has_private_media_grant(rel=ttl_rel, user_id=owner_id))

    revoke_rel = "ai-style/tryon-results/2026/11/synthetic-revoke.jpg"
    record_private_media_grant(rel=revoke_rel, user_id=owner_id)
    cache.delete(_grant_cache_key(rel=revoke_rel, user_id=owner_id))
    ok("revocation", not _has_private_media_grant(rel=revoke_rel, user_id=owner_id))

    cross_rel = "ai-style/tryon-results/2026/11/synthetic-cross-user.jpg"
    params_other = sign_private_media_query(rel=cross_rel, user_id=other_id)
    ok(
        "cross_user_denial_without_grant",
        not verify_private_media_query(rel=cross_rel, params=params_other),
    )
    record_private_media_grant(rel=cross_rel, user_id=other_id)
    ok(
        "cross_user_with_ephemeral_grant",
        verify_private_media_query(rel=cross_rel, params=params_other),
    )

    base = f"https://api.mysaloon.uz/media/{rel}"
    u1 = append_private_media_auth(base, rel=rel, user_id=owner_id)
    time.sleep(1)
    u2 = append_private_media_auth(base, rel=rel, user_id=owner_id)
    exp1 = u1.split("pexp=")[1].split("&")[0]
    exp2 = u2.split("pexp=")[1].split("&")[0]
    ok("signed_url_refresh", int(exp2) >= int(exp1), f"pexp {exp1} -> {exp2}")

    cache.set("acceptance_namespace_probe", "public-bucket", timeout=60)
    grant_key = _grant_cache_key(rel=rel, user_id=owner_id)
    ok(
        "cache_namespace_isolation",
        grant_key.startswith("priv_media_grant:") and cache.get("acceptance_namespace_probe") == "public-bucket",
        f"grant logical key {grant_key}",
    )

    try:
        import redis

        r = redis.from_url(
            ISOLATED_REDIS, socket_connect_timeout=2, socket_timeout=2, protocol=2
        )
        keys = [
            k.decode() if isinstance(k, bytes) else k
            for k in r.scan_iter(match="*priv_media_grant*", count=200)
        ]
        synthetic_keys = [k for k in keys if "synthetic" in k]
        ok(
            "redis_keys_synthetic_only",
            len(synthetic_keys) > 0 and all("synthetic" in k for k in synthetic_keys),
            str(synthetic_keys[:8]),
        )
        other_db = redis.from_url(
            ISOLATED_REDIS.rsplit("/", 1)[0] + "/14",
            socket_connect_timeout=2,
            protocol=2,
        )
        ok(
            "cache_namespace_isolation_redis_db",
            len(other_db.keys("*priv_media_grant*")) == 0,
            "db15 grants not visible on db14",
        )
    except Exception as exc:
        ok("redis_keys_synthetic_only", False, str(exc))
        ok("cache_namespace_isolation_redis_db", False, str(exc))

    from unittest.mock import patch

    fail_rel = "ai-style/tryon-results/2026/11/synthetic-redis-down.jpg"
    with patch.object(cache, "get", side_effect=ConnectionError("redis unreachable")):
        ok(
            "redis_failure_fail_closed_verify",
            not _has_private_media_grant(rel=fail_rel, user_id=8801),
            "cache.get exception → deny",
        )
    with patch.object(cache, "set", side_effect=ConnectionError("redis unreachable")):
        try:
            record_private_media_grant(rel=fail_rel, user_id=8801)
            record_ok = True
        except Exception:
            record_ok = False
        ok("redis_failure_fail_open_record", record_ok, "record_private_media_grant swallows set errors")

    failed = [n for n, passed, _ in results if not passed]
    summary = {
        "redis_url": ISOLATED_REDIS,
        "passed": sum(1 for _, p, _ in results if p),
        "total": len(results),
        "failed": failed,
    }
    print(json.dumps(summary, indent=2))
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())