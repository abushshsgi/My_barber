"""Deterministic INCI token resolution against curated facts and DB rows."""

from __future__ import annotations

import hashlib
import json
from typing import Any

from django.db.models import F
from django.utils import timezone

from ai.services.care_match import INGREDIENT_ALIASES
from ai.services.ingredient_facts import is_known_fact
from hair_advisor.constants import ANALYSIS_ALGORITHM_VERSION
from hair_advisor.models import Ingredient, UnknownIngredientOccurrence


def canon_token(raw: str) -> str:
    key = str(raw or "").strip().lower()
    if not key:
        return ""
    return INGREDIENT_ALIASES.get(key, key)


def _touch_unknown_occurrence(raw: str, normalized: str) -> None:
    norm = (normalized or raw).strip().lower()[:200]
    raw_s = raw.strip()[:200]
    if not raw_s:
        return
    row = UnknownIngredientOccurrence.objects.filter(raw_token__iexact=raw_s).first()
    now = timezone.now()
    if row is None:
        UnknownIngredientOccurrence.objects.create(
            raw_token=raw_s,
            normalized_token=norm,
            occurrence_count=1,
            last_seen_at=now,
        )
        return
    UnknownIngredientOccurrence.objects.filter(pk=row.pk).update(
        occurrence_count=F("occurrence_count") + 1,
        last_seen_at=now,
        normalized_token=norm or row.normalized_token,
    )


def resolve_ingredient_list(tokens: list[str]) -> dict[str, Any]:
    """Classify each token as known (DB or curated facts) or unknown (tracked, not invented)."""
    rows: list[dict[str, Any]] = []
    unknown: list[str] = []
    for raw in tokens:
        text = str(raw or "").strip()
        if not text:
            continue
        canon = canon_token(text)
        db = Ingredient.objects.filter(normalized_name=canon).first() if canon else None
        if db is None:
            db = Ingredient.objects.filter(inci_name__iexact=text).first()
        known = bool(db) or (bool(canon) and is_known_fact(canon))
        if not known:
            unknown.append(text)
            _touch_unknown_occurrence(text, canon)
        rows.append(
            {
                "source_text": text,
                "canonical_key": canon,
                "inci_name": db.inci_name if db else text,
                "resolution": "known" if known else "unknown",
                "ingredient_id": db.pk if db else None,
            }
        )

    return {
        "tokens": rows,
        "unknown": unknown,
        "known_count": sum(1 for r in rows if r["resolution"] == "known"),
        "unknown_count": len(unknown),
    }


def analysis_input_fingerprint(
    ingredients: list[str],
    *,
    care_product_id: int | None,
    hair_product_id: int | None,
    profile_id: int,
) -> str:
    normalized = sorted(
        canon_token(x) or str(x).strip().lower() for x in ingredients if str(x).strip()
    )
    payload = {
        "algorithm_version": ANALYSIS_ALGORITHM_VERSION,
        "care_product_id": care_product_id,
        "hair_product_id": hair_product_id,
        "profile_id": profile_id,
        "ingredients": normalized,
    }
    digest = hashlib.sha256(json.dumps(payload, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    return digest[:64]