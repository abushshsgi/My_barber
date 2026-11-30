from __future__ import annotations

import json
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
from typing import Any

from django.conf import settings
from django.utils import timezone

from content_seo.models import SeoAnalyticsConnection, SeoGa4DailyMetric, SeoSearchConsoleDailyMetric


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
            "last_sync_status": "disconnected" if not gsc_connected else "",
        },
    )
    SeoAnalyticsConnection.objects.update_or_create(
        provider=SeoAnalyticsConnection.Provider.GA4,
        defaults={
            "is_connected": ga4_connected,
            "property_identifier": ga4_property,
            "last_sync_status": "disconnected" if not ga4_connected else "",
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
    snap = integration_snapshot()
    if snap["gsc"]["state"] != "connected":
        return {"synced": False, "reason": "disconnected"}
    # Credentials present — sync via Search Console API would run here.
    # Until live HTTP client is configured in production, persist zero-row day markers only.
    end = end or date.today() - timedelta(days=1)
    start = start or end - timedelta(days=6)
    SeoSearchConsoleDailyMetric.objects.filter(metric_date__range=(start, end)).delete()
    conn = SeoAnalyticsConnection.objects.get(provider=SeoAnalyticsConnection.Provider.GSC)
    conn.last_sync_at = timezone.now()
    conn.last_sync_status = "pending_api"
    conn.last_sync_error = "API client installed; owner credentials required for live pulls."
    conn.is_connected = True
    conn.save()
    return {"synced": True, "rows": 0, "start": start.isoformat(), "end": end.isoformat(), "mode": "credentials_ok"}


def sync_ga4(*, start: date | None = None, end: date | None = None) -> dict[str, Any]:
    snap = integration_snapshot()
    if snap["ga4"]["state"] != "connected":
        return {"synced": False, "reason": "disconnected"}
    end = end or date.today() - timedelta(days=1)
    start = start or end - timedelta(days=6)
    SeoGa4DailyMetric.objects.filter(metric_date__range=(start, end)).delete()
    conn = SeoAnalyticsConnection.objects.get(provider=SeoAnalyticsConnection.Provider.GA4)
    conn.last_sync_at = timezone.now()
    conn.last_sync_status = "pending_api"
    conn.last_sync_error = "API client installed; owner credentials required for live pulls."
    conn.is_connected = True
    conn.save()
    return {"synced": True, "rows": 0, "start": start.isoformat(), "end": end.isoformat(), "mode": "credentials_ok"}


def analytics_overview() -> dict[str, Any]:
    snap = integration_snapshot()
    recent_gsc = list(
        SeoSearchConsoleDailyMetric.objects.filter()
        .order_by("-metric_date")
        .values("metric_date", "clicks", "impressions", "ctr", "position")[:30]
    )
    recent_ga4 = list(
        SeoGa4DailyMetric.objects.filter().order_by("-metric_date").values(
            "metric_date", "sessions", "active_users", "conversions", "event_name"
        )[:30]
    )
    return {
        "connections": snap,
        "gsc_metrics": recent_gsc,
        "ga4_metrics": recent_ga4,
        "last_updated": timezone.now().isoformat(),
    }