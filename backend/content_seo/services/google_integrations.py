from __future__ import annotations

import json
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
from typing import Any

import requests
from django.conf import settings
from django.utils import timezone

from content_seo.models import (
    SeoAnalyticsConnection,
    SeoAnalyticsSyncRun,
    SeoArticle,
    SeoGa4DailyMetric,
    SeoSearchConsoleDailyMetric,
)
from content_seo.services.article_analytics import first_party_article_stats


def _service_account_json() -> dict | None:
    raw = (getattr(settings, "GOOGLE_GSC_SERVICE_ACCOUNT_JSON", "") or "").strip()
    if raw:
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return None
    path = (getattr(settings, "GOOGLE_GSC_SERVICE_ACCOUNT_FILE", "") or "").strip()
    if path and Path(path).is_file():
        return json.loads(Path(path).read_text(encoding="utf-8"))
    ga4_raw = (getattr(settings, "GOOGLE_GA4_SERVICE_ACCOUNT_JSON", "") or "").strip()
    if ga4_raw:
        try:
            return json.loads(ga4_raw)
        except json.JSONDecodeError:
            return None
    ga4_path = (getattr(settings, "GOOGLE_GA4_SERVICE_ACCOUNT_FILE", "") or "").strip()
    if ga4_path and Path(ga4_path).is_file():
        return json.loads(Path(ga4_path).read_text(encoding="utf-8"))
    return None


def integration_snapshot() -> dict[str, Any]:
    gsc_property = (getattr(settings, "GOOGLE_GSC_PROPERTY_URL", "") or "").strip()
    ga4_property = (getattr(settings, "GOOGLE_GA4_PROPERTY_ID", "") or "").strip()
    creds = _service_account_json() is not None
    gsc_connected = bool(gsc_property and creds)
    ga4_connected = bool(ga4_property and creds)
    SeoAnalyticsConnection.objects.update_or_create(
        provider=SeoAnalyticsConnection.Provider.GSC,
        defaults={
            "is_connected": gsc_connected,
            "property_identifier": gsc_property,
            "last_sync_status": "disconnected" if not gsc_connected else "idle",
            "last_sync_error": "" if gsc_connected else "missing_credentials",
        },
    )
    SeoAnalyticsConnection.objects.update_or_create(
        provider=SeoAnalyticsConnection.Provider.GA4,
        defaults={
            "is_connected": ga4_connected,
            "property_identifier": ga4_property,
            "last_sync_status": "disconnected" if not ga4_connected else "idle",
            "last_sync_error": "" if ga4_connected else "missing_credentials",
        },
    )
    return {
        "gsc": {
            "state": "connected" if gsc_connected else "disconnected",
            "property": gsc_property,
            "reason": "" if gsc_connected else "missing_credentials",
        },
        "ga4": {
            "state": "connected" if ga4_connected else "disconnected",
            "property": ga4_property,
            "reason": "" if ga4_connected else "missing_credentials",
        },
    }


def sync_search_console(*, start: date | None = None, end: date | None = None) -> dict[str, Any]:
    run = SeoAnalyticsSyncRun.objects.create(provider=SeoAnalyticsSyncRun.Provider.GSC)
    snap = integration_snapshot()
    conn = SeoAnalyticsConnection.objects.get(provider=SeoAnalyticsConnection.Provider.GSC)
    if snap["gsc"]["state"] != "connected":
        conn.last_sync_status = "disconnected"
        conn.last_sync_error = "missing_credentials"
        conn.save(update_fields=["last_sync_status", "last_sync_error", "updated_at"])
        run.status = SeoAnalyticsSyncRun.Status.FAILED
        run.error_message = "disconnected"
        run.finished_at = timezone.now()
        run.save()
        return {"synced": False, "reason": "disconnected"}

    end = end or date.today() - timedelta(days=1)
    start = start or end - timedelta(days=6)
    created = 0
    try:
        from content_seo.services.google_api_client import gsc_search_analytics

        rows = gsc_search_analytics(
            site_url=snap["gsc"]["property"],
            start_date=start.isoformat(),
            end_date=end.isoformat(),
            dimensions=["date", "query", "page"],
        )
        SeoSearchConsoleDailyMetric.objects.filter(metric_date__range=(start, end)).delete()
        for row in rows:
            keys = row.get("keys") or ["", "", ""]
            day_raw, query, page = (keys + ["", "", ""])[:3]
            try:
                metric_date = date.fromisoformat(str(day_raw)[:10])
            except ValueError:
                continue
            SeoSearchConsoleDailyMetric.objects.create(
                metric_date=metric_date,
                query=str(query)[:512],
                page_path=str(page)[:512],
                clicks=int(row.get("clicks") or 0),
                impressions=int(row.get("impressions") or 0),
                ctr=Decimal(str(row.get("ctr") or 0)),
                position=Decimal(str(row.get("position") or 0)),
            )
            created += 1
        conn.last_sync_at = timezone.now()
        conn.last_sync_status = "ok"
        conn.last_sync_error = ""
        conn.save()
        run.status = SeoAnalyticsSyncRun.Status.SUCCESS
        run.rows_ingested = created
        run.finished_at = timezone.now()
        run.save()
        return {"synced": True, "rows": created, "start": start.isoformat(), "end": end.isoformat()}
    except (requests.RequestException, RuntimeError, ValueError) as exc:
        conn.last_sync_at = timezone.now()
        conn.last_sync_status = "error"
        conn.last_sync_error = str(exc)[:500]
        conn.save()
        run.status = SeoAnalyticsSyncRun.Status.FAILED
        run.error_message = str(exc)[:500]
        run.finished_at = timezone.now()
        run.save()
        logger = __import__("logging").getLogger(__name__)
        logger.warning("GSC sync failed: %s", exc)
        return {"synced": False, "reason": "api_error", "detail": str(exc)[:200]}


def sync_ga4(*, start: date | None = None, end: date | None = None) -> dict[str, Any]:
    run = SeoAnalyticsSyncRun.objects.create(provider=SeoAnalyticsSyncRun.Provider.GA4)
    snap = integration_snapshot()
    conn = SeoAnalyticsConnection.objects.get(provider=SeoAnalyticsConnection.Provider.GA4)
    if snap["ga4"]["state"] != "connected":
        conn.last_sync_status = "disconnected"
        conn.last_sync_error = "missing_credentials"
        conn.save(update_fields=["last_sync_status", "last_sync_error", "updated_at"])
        run.status = SeoAnalyticsSyncRun.Status.FAILED
        run.error_message = "disconnected"
        run.finished_at = timezone.now()
        run.save()
        return {"synced": False, "reason": "disconnected"}

    end = end or date.today() - timedelta(days=1)
    start = start or end - timedelta(days=6)
    created = 0
    try:
        from content_seo.services.google_api_client import ga4_run_report

        rows = ga4_run_report(
            property_id=snap["ga4"]["property"],
            start_date=start.isoformat(),
            end_date=end.isoformat(),
            dimensions=["date", "pagePath"],
            metrics=["sessions", "activeUsers", "engagedSessions", "conversions"],
        )
        SeoGa4DailyMetric.objects.filter(metric_date__range=(start, end)).delete()
        for row in rows:
            day_raw = row.get("date") or ""
            try:
                metric_date = date.fromisoformat(str(day_raw)[:10])
            except ValueError:
                continue
            SeoGa4DailyMetric.objects.create(
                metric_date=metric_date,
                page_path=str(row.get("pagePath") or "")[:512],
                event_name="",
                sessions=int(row.get("sessions") or 0),
                active_users=int(row.get("activeUsers") or 0),
                engaged_sessions=int(row.get("engagedSessions") or 0),
                conversions=int(row.get("conversions") or 0),
            )
            created += 1
        conn.last_sync_at = timezone.now()
        conn.last_sync_status = "ok"
        conn.last_sync_error = ""
        conn.save()
        run.status = SeoAnalyticsSyncRun.Status.SUCCESS
        run.rows_ingested = created
        run.finished_at = timezone.now()
        run.save()
        return {"synced": True, "rows": created, "start": start.isoformat(), "end": end.isoformat()}
    except (requests.RequestException, RuntimeError, ValueError) as exc:
        conn.last_sync_at = timezone.now()
        conn.last_sync_status = "error"
        conn.last_sync_error = str(exc)[:500]
        conn.save()
        run.status = SeoAnalyticsSyncRun.Status.FAILED
        run.error_message = str(exc)[:500]
        run.finished_at = timezone.now()
        run.save()
        logger = __import__("logging").getLogger(__name__)
        logger.warning("GA4 sync failed: %s", exc)
        return {"synced": False, "reason": "api_error", "detail": str(exc)[:200]}


def _guide_preview_path(slug: str, locale: str) -> str:
    base = "/blog" if locale == "uz" else f"/{locale}/blog"
    return f"{base}/{slug}"


def _path_matches_metric(page_path: str, preview_path: str) -> bool:
    if not page_path or not preview_path:
        return False
    p = page_path.split("?")[0].rstrip("/")
    target = preview_path.rstrip("/")
    return p == target or p.endswith(target)


def article_performance_rows(*, lookback_days: int = 28) -> list[dict[str, Any]]:
    """Roll up synced GSC/GA4 rows per published guide — empty until a successful sync."""
    since = timezone.now().date() - timedelta(days=max(1, lookback_days))
    articles = list(
        SeoArticle.objects.filter(status=SeoArticle.Status.PUBLISHED).values(
            "id", "slug", "locale", "title"
        )
    )
    if not articles:
        return []
    paths = {
        str(row["id"]): _guide_preview_path(row["slug"], row["locale"])
        for row in articles
    }
    by_id: dict[str, dict[str, Any]] = {}
    for row in articles:
        aid = str(row["id"])
        by_id[aid] = {
            "article_id": aid,
            "slug": row["slug"],
            "locale": row["locale"],
            "title": row["title"],
            "preview_path": paths[aid],
            "gsc_clicks": 0,
            "gsc_impressions": 0,
            "ga4_sessions": 0,
            "ga4_active_users": 0,
            "ga4_conversions": 0,
        }
    for m in SeoSearchConsoleDailyMetric.objects.filter(metric_date__gte=since).values(
        "page_path", "clicks", "impressions"
    ):
        pp = m.get("page_path") or ""
        for aid, preview in paths.items():
            if _path_matches_metric(pp, preview):
                by_id[aid]["gsc_clicks"] += int(m.get("clicks") or 0)
                by_id[aid]["gsc_impressions"] += int(m.get("impressions") or 0)
    for m in SeoGa4DailyMetric.objects.filter(metric_date__gte=since).values(
        "page_path", "sessions", "active_users", "conversions"
    ):
        pp = m.get("page_path") or ""
        for aid, preview in paths.items():
            if _path_matches_metric(pp, preview):
                by_id[aid]["ga4_sessions"] += int(m.get("sessions") or 0)
                by_id[aid]["ga4_active_users"] += int(m.get("active_users") or 0)
                by_id[aid]["ga4_conversions"] += int(m.get("conversions") or 0)
    rows = list(by_id.values())
    rows.sort(key=lambda r: (r["gsc_clicks"], r["ga4_sessions"]), reverse=True)
    return rows


def analytics_overview() -> dict[str, Any]:
    snap = integration_snapshot()
    recent_gsc = list(
        SeoSearchConsoleDailyMetric.objects.filter()
        .order_by("-metric_date")
        .values("metric_date", "query", "page_path", "clicks", "impressions", "ctr", "position")[:50]
    )
    recent_ga4 = list(
        SeoGa4DailyMetric.objects.filter().order_by("-metric_date").values(
            "metric_date",
            "page_path",
            "sessions",
            "active_users",
            "conversions",
        )[:50]
    )
    conn_gsc = SeoAnalyticsConnection.objects.filter(provider=SeoAnalyticsConnection.Provider.GSC).first()
    conn_ga4 = SeoAnalyticsConnection.objects.filter(provider=SeoAnalyticsConnection.Provider.GA4).first()
    # surface last API/sync errors without fabricating metrics
    for provider_key, conn in (("gsc", conn_gsc), ("ga4", conn_ga4)):
        if conn and conn.last_sync_error and snap[provider_key]["state"] == "connected":
            snap[provider_key]["state"] = "error"
            snap[provider_key]["reason"] = (conn.last_sync_error or "sync_failed")[:200]
        elif conn and not snap[provider_key]["reason"] and conn.last_sync_status == "failed":
            snap[provider_key]["state"] = "error"
            snap[provider_key]["reason"] = (conn.last_sync_error or "sync_failed")[:200]
    sync_runs = list(
        SeoAnalyticsSyncRun.objects.order_by("-started_at")
        .values(
            "id",
            "provider",
            "status",
            "rows_ingested",
            "error_message",
            "started_at",
            "finished_at",
        )[:20]
    )
    for run in sync_runs:
        run["id"] = str(run["id"])
        if run.get("started_at"):
            run["started_at"] = run["started_at"].isoformat()
        if run.get("finished_at"):
            run["finished_at"] = run["finished_at"].isoformat()
    return {
        "connections": snap,
        "gsc_metrics": recent_gsc,
        "ga4_metrics": recent_ga4,
        "gsc_recent": recent_gsc,
        "ga4_recent": recent_ga4,
        "article_performance": article_performance_rows(),
        "first_party": first_party_article_stats(),
        "sync_runs": sync_runs,
        "gsc_last_sync": conn_gsc.last_sync_at.isoformat() if conn_gsc and conn_gsc.last_sync_at else None,
        "ga4_last_sync": conn_ga4.last_sync_at.isoformat() if conn_ga4 and conn_ga4.last_sync_at else None,
        "last_updated": timezone.now().isoformat(),
    }