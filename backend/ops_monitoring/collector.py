from __future__ import annotations

import shutil
from datetime import timedelta
from typing import Any

from django.conf import settings
from django.db import connection
from django.utils import timezone


def _disk_pct() -> float | None:
    try:
        usage = shutil.disk_usage("/")
        return round(usage.used / usage.total * 100, 2)
    except Exception:
        return None


def _postgres_connections() -> dict[str, Any]:
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT count(*) FROM pg_stat_activity")
            active = cursor.fetchone()[0]
        return {"active": int(active), "available": True}
    except Exception:
        return {"active": None, "available": False}


def collect_metrics() -> dict[str, Any]:
    from config.redis_health import redis_health_payload

    redis = redis_health_payload()
    metrics: dict[str, Any] = {
        "collected_at": timezone.now().isoformat(),
        "redis": redis,
        "disk_used_pct": _disk_pct(),
        "postgres": _postgres_connections(),
        "django": {"debug": bool(settings.DEBUG)},
    }

    try:
        from ai.models import TryOnTask

        pending = TryOnTask.objects.filter(status=TryOnTask.Status.PENDING).count()
        processing = TryOnTask.objects.filter(
            status__in=(TryOnTask.Status.PROCESSING, TryOnTask.Status.RETRYING)
        ).count()
        oldest = (
            TryOnTask.objects.filter(status=TryOnTask.Status.PENDING)
            .order_by("created_at")
            .values_list("created_at", flat=True)
            .first()
        )
        metrics["tryon_queue"] = {
            "pending": pending,
            "processing": processing,
            "oldest_pending_at": oldest.isoformat() if oldest else None,
        }
    except Exception as exc:
        metrics["tryon_queue"] = {"error": str(exc)[:200]}

    try:
        from content_seo.models import ContentAiJob

        stuck = ContentAiJob.objects.filter(status=ContentAiJob.Status.RUNNING).count()
        queued = ContentAiJob.objects.filter(status=ContentAiJob.Status.QUEUED).count()
        metrics["content_ai_queue"] = {"queued": queued, "processing": stuck}
    except Exception as exc:
        metrics["content_ai_queue"] = {"error": str(exc)[:200]}

    try:
        from ai.platform.runtime import monitoring_summary

        start = timezone.now() - timedelta(hours=24)
        metrics["ai_platform_24h"] = monitoring_summary(start=start, end=timezone.now())
    except Exception as exc:
        metrics["ai_platform_24h"] = {"error": str(exc)[:200]}

    try:
        from content_seo.services.google_integrations import integration_snapshot

        metrics["analytics_sync"] = integration_snapshot()
    except Exception as exc:
        metrics["analytics_sync"] = {"error": str(exc)[:200]}

    return metrics


DEFAULT_THRESHOLDS = {
    "disk_used_pct_critical": 90,
    "tryon_queue_pending_warning": 50,
    "tryon_queue_pending_critical": 200,
    "redis_unhealthy_critical": True,
}


def evaluate_alerts(metrics: dict[str, Any]) -> list[dict[str, Any]]:
    thresholds = {**DEFAULT_THRESHOLDS, **(getattr(settings, "MONITORING_THRESHOLDS", {}) or {})}
    alerts: list[dict[str, Any]] = []

    disk = metrics.get("disk_used_pct")
    if isinstance(disk, (int, float)) and disk >= thresholds["disk_used_pct_critical"]:
        alerts.append(
            {
                "dedupe_key": "disk_usage",
                "severity": "critical",
                "title": "Disk usage high",
                "detail": f"Disk used {disk}%",
                "metric_value": {"disk_used_pct": disk},
            }
        )

    redis = metrics.get("redis") or {}
    if thresholds.get("redis_unhealthy_critical") and not redis.get("ok", True):
        alerts.append(
            {
                "dedupe_key": "redis_health",
                "severity": "critical",
                "title": "Redis unhealthy",
                "detail": str(redis.get("error") or "redis check failed")[:240],
                "metric_value": redis,
            }
        )

    tryon = metrics.get("tryon_queue") or {}
    pending = tryon.get("pending")
    if isinstance(pending, int):
        if pending >= thresholds["tryon_queue_pending_critical"]:
            sev = "critical"
        elif pending >= thresholds["tryon_queue_pending_warning"]:
            sev = "warning"
        else:
            sev = None
        if sev:
            alerts.append(
                {
                    "dedupe_key": "tryon_queue_depth",
                    "severity": sev,
                    "title": "Try-on queue backlog",
                    "detail": f"Pending tasks: {pending}",
                    "metric_value": tryon,
                }
            )

    return alerts


def persist_snapshot_and_alerts() -> dict[str, Any]:
    from ops_monitoring.models import MonitoringAlert, MonitoringSnapshot

    metrics = collect_metrics()
    snapshot = MonitoringSnapshot.objects.create(metrics=metrics)
    fired = evaluate_alerts(metrics)
    for row in fired:
        alert, created = MonitoringAlert.objects.get_or_create(
            dedupe_key=row["dedupe_key"],
            status=MonitoringAlert.Status.OPEN,
            defaults={
                "severity": row["severity"],
                "title": row["title"],
                "detail": row["detail"],
                "metric_value": row.get("metric_value") or {},
            },
        )
        if not created:
            alert.last_seen_at = timezone.now()
            alert.detail = row["detail"]
            alert.metric_value = row.get("metric_value") or {}
            alert.save(update_fields=["last_seen_at", "detail", "metric_value"])

    open_keys = {row["dedupe_key"] for row in fired}
    for resolved in MonitoringAlert.objects.filter(status=MonitoringAlert.Status.OPEN).exclude(
        dedupe_key__in=open_keys
    ):
        resolved.status = MonitoringAlert.Status.RESOLVED
        resolved.resolved_at = timezone.now()
        resolved.save(update_fields=["status", "resolved_at", "last_seen_at"])

    return {"snapshot_id": str(snapshot.id), "alerts_fired": len(fired)}