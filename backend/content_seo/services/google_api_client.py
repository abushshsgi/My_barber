from __future__ import annotations

import json
import logging
import time
from functools import lru_cache
from pathlib import Path
from typing import Any, Callable, TypeVar

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

T = TypeVar("T")

GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"
GA4_SCOPE = "https://www.googleapis.com/auth/analytics.readonly"


def _parse_service_account() -> dict[str, Any] | None:
    for raw in (
        getattr(settings, "GOOGLE_GSC_SERVICE_ACCOUNT_JSON", ""),
        getattr(settings, "GOOGLE_GA4_SERVICE_ACCOUNT_JSON", ""),
    ):
        text = (raw or "").strip()
        if text:
            try:
                return json.loads(text)
            except json.JSONDecodeError:
                continue
    for path_str in (
        getattr(settings, "GOOGLE_GSC_SERVICE_ACCOUNT_FILE", ""),
        getattr(settings, "GOOGLE_GA4_SERVICE_ACCOUNT_FILE", ""),
    ):
        path = Path((path_str or "").strip())
        if path.is_file():
            return json.loads(path.read_text(encoding="utf-8"))
    return None


@lru_cache(maxsize=2)
def _credentials(scopes: tuple[str, ...]):
    from google.oauth2 import service_account

    info = _parse_service_account()
    if not info:
        raise RuntimeError("Google service account not configured")
    return service_account.Credentials.from_service_account_info(info, scopes=list(scopes))


def _with_retries(fn: Callable[[], T], *, attempts: int = 3) -> T:
    delay = 0.6
    last: Exception | None = None
    for attempt in range(attempts):
        try:
            return fn()
        except requests.RequestException as exc:
            last = exc
            status = getattr(getattr(exc, "response", None), "status_code", None)
            if status in (429, 500, 502, 503, 504) and attempt + 1 < attempts:
                time.sleep(delay)
                delay *= 2
                continue
            raise
    if last:
        raise last
    raise RuntimeError("retry_failed")


def access_token(scopes: tuple[str, ...]) -> str:
    import google.auth.transport.requests

    creds = _credentials(scopes)
    creds.refresh(google.auth.transport.requests.Request())
    if not creds.token:
        raise RuntimeError("empty token")
    return creds.token


def gsc_search_analytics(
    *,
    site_url: str,
    start_date: str,
    end_date: str,
    dimensions: list[str],
    row_limit: int = 250,
) -> list[dict[str, Any]]:
    token = access_token((GSC_SCOPE,))
    encoded_site = requests.utils.quote(site_url, safe="")
    url = f"https://www.googleapis.com/webmasters/v3/sites/{encoded_site}/searchAnalytics/query"
    payload = {
        "startDate": start_date,
        "endDate": end_date,
        "dimensions": dimensions,
        "rowLimit": row_limit,
    }
    def _call():
        res = requests.post(
            url,
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json=payload,
            timeout=60,
        )
        res.raise_for_status()
        return res

    res = _with_retries(_call)
    rows = res.json().get("rows") or []
    out: list[dict[str, Any]] = []
    for row in rows:
        keys = row.get("keys") or []
        out.append(
            {
                "keys": keys,
                "clicks": row.get("clicks", 0),
                "impressions": row.get("impressions", 0),
                "ctr": row.get("ctr", 0),
                "position": row.get("position", 0),
            }
        )
    return out


def ga4_run_report(
    *,
    property_id: str,
    start_date: str,
    end_date: str,
    dimensions: list[str],
    metrics: list[str],
    limit: int = 250,
) -> list[dict[str, Any]]:
    token = access_token((GA4_SCOPE,))
    pid = property_id.removeprefix("properties/")
    url = f"https://analyticsdata.googleapis.com/v1beta/properties/{pid}:runReport"
    body = {
        "dateRanges": [{"startDate": start_date, "endDate": end_date}],
        "dimensions": [{"name": d} for d in dimensions],
        "metrics": [{"name": m} for m in metrics],
        "limit": limit,
    }
    def _call():
        res = requests.post(
            url,
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json=body,
            timeout=60,
        )
        res.raise_for_status()
        return res

    data = _with_retries(_call).json()
    dim_headers = [h.get("name") for h in data.get("dimensionHeaders") or []]
    metric_headers = [h.get("name") for h in data.get("metricHeaders") or []]
    rows_out: list[dict[str, Any]] = []
    for row in data.get("rows") or []:
        item: dict[str, Any] = {}
        for idx, val in enumerate(row.get("dimensionValues") or []):
            if idx < len(dim_headers):
                item[dim_headers[idx]] = val.get("value", "")
        for idx, val in enumerate(row.get("metricValues") or []):
            if idx < len(metric_headers):
                item[metric_headers[idx]] = val.get("value", "0")
        rows_out.append(item)
    return rows_out