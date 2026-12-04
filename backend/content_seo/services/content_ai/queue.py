"""Redis-backed Content AI job queue with PostgreSQL as source of truth."""

from __future__ import annotations

import json
import logging
import os
import time
import uuid
from datetime import timedelta
from typing import Any

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from config.redis_url import get_redis_url, redis_blocking_client_kwargs, redis_client_kwargs
from content_seo.models import ContentAiJob

logger = logging.getLogger(__name__)

QUEUE_KEY = "mysaloon:content_ai:queue"
PROCESSING_KEY = "mysaloon:content_ai:processing"
WORKERS_KEY = "mysaloon:content_ai:workers"
CANCEL_KEY_PREFIX = "mysaloon:content_ai:cancel:"

_WORKER_ID = (os.environ.get("CONTENT_AI_WORKER_ID") or "").strip() or uuid.uuid4().hex[:12]


def _redis_client(*, blocking: bool = False):
    url = get_redis_url()
    if not url:
        return None
    try:
        import redis

        kwargs = redis_blocking_client_kwargs() if blocking else redis_client_kwargs()
        return redis.from_url(url, **kwargs)
    except Exception as exc:
        logger.warning("Content AI Redis client error: %s", exc)
        return None


def is_queue_enabled() -> bool:
    if not get_redis_url():
        return False
    raw = getattr(settings, "CONTENT_AI_QUEUE_ENABLED", True)
    if isinstance(raw, str):
        return raw.strip().lower() in ("1", "true", "yes", "on")
    return bool(raw)


def should_run_async() -> bool:
    if getattr(settings, "CONTENT_AI_FORCE_SYNC", False):
        return False
    if getattr(settings, "CONTENT_AI_FIXTURE_MODE", False):
        return False
    return is_queue_enabled()


def enqueue_job_id(job_id: str) -> bool:
    client = _redis_client()
    if client is None:
        return False
    try:
        client.rpush(QUEUE_KEY, job_id)
        return True
    except Exception as exc:
        logger.warning("Content AI enqueue failed: %s", exc)
        return False


def mark_worker_heartbeat() -> None:
    client = _redis_client()
    if client is None:
        return
    try:
        client.hset(
            WORKERS_KEY,
            _WORKER_ID,
            json.dumps({"at": timezone.now().isoformat(), "pid": os.getpid()}),
        )
        client.expire(WORKERS_KEY, 120)
    except Exception:
        pass


def queue_health_lite() -> dict[str, Any]:
    """Redis/worker snapshot without DB — safe for provider status on SimpleTestCase."""
    if not is_queue_enabled():
        return {"enabled": False, "redis": False, "depth": 0, "workers": 0}
    client = _redis_client()
    if client is None:
        return {"enabled": False, "redis": False, "depth": 0, "workers": 0}
    try:
        depth = int(client.llen(QUEUE_KEY) or 0) + int(client.zcard(PROCESSING_KEY) or 0)
        workers = int(client.hlen(WORKERS_KEY) or 0)
    except Exception:
        depth, workers = 0, 0
    return {
        "enabled": True,
        "redis": True,
        "depth": depth,
        "workers": workers,
        "worker_id": _WORKER_ID,
    }


def queue_health() -> dict[str, Any]:
    base = queue_health_lite()
    if not base.get("redis"):
        base["queued_db"] = 0
        base["running_db"] = 0
        return base
    running_db = ContentAiJob.objects.filter(status=ContentAiJob.Status.RUNNING).count()
    queued_db = ContentAiJob.objects.filter(status=ContentAiJob.Status.QUEUED).count()
    return {
        **base,
        "queued_db": queued_db,
        "running_db": running_db,
    }


def signal_cancel(job_id: str) -> None:
    client = _redis_client()
    if client is None:
        return
    try:
        client.setex(f"{CANCEL_KEY_PREFIX}{job_id}", 3600, "1")
    except Exception:
        pass


def cancel_requested(job_id: str) -> bool:
    client = _redis_client()
    if client is None:
        return False
    try:
        return bool(client.get(f"{CANCEL_KEY_PREFIX}{job_id}"))
    except Exception:
        return False


def recover_stale_jobs(*, lease_minutes: int = 15) -> int:
    """Re-queue jobs stuck in running past lease (worker crash)."""
    cutoff = timezone.now() - timedelta(minutes=max(5, lease_minutes))
    stale = list(
        ContentAiJob.objects.filter(
            status=ContentAiJob.Status.RUNNING,
            lease_expires_at__lt=cutoff,
        ).values_list("id", flat=True)[:50]
    )
    if not stale:
        return 0
    client = _redis_client()
    recovered = 0
    for job_id in stale:
        with transaction.atomic():
            job = ContentAiJob.objects.select_for_update().filter(pk=job_id).first()
            if not job or job.status != ContentAiJob.Status.RUNNING:
                continue
            job.status = ContentAiJob.Status.QUEUED
            job.lease_expires_at = None
            job.progress_message = "Worker qayta tiklandi — navbatga qaytarildi."
            job.save(
                update_fields=["status", "lease_expires_at", "progress_message"]
            )
        if client and enqueue_job_id(str(job_id)):
            recovered += 1
        elif not client:
            from content_seo.services.content_ai.worker_ops import run_job_sync

            run_job_sync(str(job_id))
            recovered += 1
    return recovered


def process_next_content_ai_job(*, block_seconds: int = 5) -> bool:
    """Pop one job from Redis and execute. Returns True if a job was handled."""
    client = _redis_client(blocking=True)
    if client is None:
        time.sleep(block_seconds)
        return False

    mark_worker_heartbeat()
    job_id: str | None = None
    try:
        item = client.brpop(QUEUE_KEY, timeout=max(1, block_seconds))
        if not item:
            return False
        job_id = (item[1] or b"").decode("utf-8", errors="replace").strip()
        if not job_id:
            return False
        client.zadd(PROCESSING_KEY, {job_id: time.time()})
    except Exception as exc:
        logger.warning("Content AI BRPOP error: %s", exc)
        return False

    try:
        from content_seo.services.content_ai.worker_ops import run_job_sync

        run_job_sync(job_id)
        return True
    finally:
        try:
            client.zrem(PROCESSING_KEY, job_id)
        except Exception:
            pass