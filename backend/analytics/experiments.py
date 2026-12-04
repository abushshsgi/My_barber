"""Deterministic visitor bucketing for feature-flagged experiments (no PII)."""

from __future__ import annotations

import hashlib
from typing import Any

from django.conf import settings


def experiment_variant(*, visitor_key: str, experiment_key: str) -> str:
    experiments = getattr(settings, "GROWTH_EXPERIMENTS", {}) or {}
    cfg = experiments.get(experiment_key)
    if not isinstance(cfg, dict):
        return "control"
    control_pct = int(cfg.get("control_pct", 50))
    control_pct = max(0, min(100, control_pct))
    digest = hashlib.sha256(f"{experiment_key}:{visitor_key}".encode()).hexdigest()
    bucket = int(digest[:8], 16) % 100
    return "control" if bucket < control_pct else "variant"


def list_experiments(visitor_key: str) -> dict[str, Any]:
    experiments = getattr(settings, "GROWTH_EXPERIMENTS", {}) or {}
    return {
        key: experiment_variant(visitor_key=visitor_key, experiment_key=key)
        for key in experiments.keys()
    }