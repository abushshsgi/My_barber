"""Aggregate Hair Advisor scanner recognition telemetry from stored scan metadata."""

from __future__ import annotations

from collections import defaultdict
from datetime import timedelta
from typing import Any

from django.db.models import Count
from django.utils import timezone

from hair_advisor.models import HairScan


def build_scanner_recognition_summary(*, days: int = 7) -> dict[str, Any]:
    """Privacy-preserving aggregates — no OCR text or image paths."""
    days = max(1, min(int(days or 7), 90))
    since = timezone.now() - timedelta(days=days)
    qs = HairScan.objects.filter(created_at__gte=since)

    status_counts = dict(qs.values("status").annotate(c=Count("id")).values_list("status", "c"))
    total = sum(status_counts.values())

    latency_buckets: list[int] = []
    error_categories: dict[str, int] = defaultdict(int)
    methods: dict[str, int] = defaultdict(int)
    ai_fallback = 0
    provider_latencies: dict[str, list[int]] = defaultdict(list)

    for scan in qs.iterator(chunk_size=200):
        meta = scan.recognition_meta if isinstance(scan.recognition_meta, dict) else {}
        analytics = meta.get("analytics") if isinstance(meta.get("analytics"), dict) else meta
        lat = analytics.get("recognition_latency_ms")
        if isinstance(lat, int) and lat >= 0:
            latency_buckets.append(lat)
        err = analytics.get("error_category") or meta.get("error_category")
        if err:
            error_categories[str(err)] += 1
        method = analytics.get("scan_method") or scan.input_method
        if method:
            methods[str(method)] += 1
        if analytics.get("ai_fallback_used"):
            ai_fallback += 1
        engine = str(analytics.get("engine") or "hybrid_v3")
        if isinstance(lat, int):
            provider_latencies[engine].append(lat)

    latency_buckets.sort()
    median = latency_buckets[len(latency_buckets) // 2] if latency_buckets else None
    p95 = latency_buckets[int(len(latency_buckets) * 0.95)] if latency_buckets else None

    by_engine = {}
    for engine, samples in provider_latencies.items():
        samples.sort()
        by_engine[engine] = {
            "count": len(samples),
            "median_ms": samples[len(samples) // 2] if samples else None,
            "p95_ms": samples[int(len(samples) * 0.95)] if samples else None,
        }

    unknown = status_counts.get(HairScan.Status.PRODUCT_NOT_FOUND, 0)
    ambiguous = qs.filter(status=HairScan.Status.NEEDS_CONFIRMATION).count()

    return {
        "period_days": days,
        "since": since.isoformat(),
        "total_scans": total,
        "status_counts": status_counts,
        "unknown_product_scans": unknown,
        "needs_confirmation_scans": ambiguous,
        "ai_fallback_used_count": ai_fallback,
        "scan_methods": dict(methods),
        "error_categories": dict(error_categories),
        "latency_ms": {"median": median, "p95": p95, "samples": len(latency_buckets)},
        "by_engine": by_engine,
    }