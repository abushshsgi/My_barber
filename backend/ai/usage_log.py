"""Morf AI / AI Style — generation usage yozuvlari."""

from __future__ import annotations

import logging
from decimal import Decimal
from typing import Any

from django.db import transaction

logger = logging.getLogger(__name__)


def record_ai_generation(
    *,
    user_id: int | None,
    kind: str,
    status: str,
    prompt: str = "",
    style_id: str = "",
    style_title: str = "",
    model: str = "",
    provider: str = "",
    job_id: str = "",
    prompt_tokens: int = 0,
    candidates_tokens: int = 0,
    thoughts_tokens: int = 0,
    total_tokens: int = 0,
    cost_usd: Decimal | float | str = Decimal("0"),
    tokens_estimated: bool = False,
    latency_ms: int = 0,
    error_detail: str = "",
    prompt_version_id: int | None = None,
    ab_variant: str = "",
    estimated_cost_usd: Decimal | float | str | None = None,
) -> Any | None:
    """Har bir AI chaqiruvni DB ga yozadi. Xato bo'lsa asosiy flow uzilmasin."""
    try:
        from ai.models import AiGenerationUsage

        cost = cost_usd if isinstance(cost_usd, Decimal) else Decimal(str(cost_usd or 0))
        with transaction.atomic():
            row = AiGenerationUsage.objects.create(
                user_id=user_id,
                kind=kind,
                status=status,
                prompt=(prompt or "")[:8000],
                style_id=(style_id or "")[:64],
                style_title=(style_title or "")[:120],
                model=(model or "")[:80],
                provider=(provider or "")[:32],
                job_id=(job_id or "")[:64],
                prompt_tokens=max(0, int(prompt_tokens or 0)),
                candidates_tokens=max(0, int(candidates_tokens or 0)),
                thoughts_tokens=max(0, int(thoughts_tokens or 0)),
                total_tokens=max(0, int(total_tokens or 0)),
                cost_usd=cost,
                tokens_estimated=bool(tokens_estimated),
                latency_ms=max(0, int(latency_ms or 0)),
                error_detail=(error_detail or "")[:500],
            )
        try:
            from ai.platform.constants import MORPH_KIND_MAP
            from ai.platform.runtime import write_audit_log

            feature_key = next((fk for fk, k in MORPH_KIND_MAP.items() if k == kind), kind)
            est = None
            if estimated_cost_usd is not None:
                est = (
                    estimated_cost_usd
                    if isinstance(estimated_cost_usd, Decimal)
                    else Decimal(str(estimated_cost_usd or 0))
                )
            write_audit_log(
                feature_key=feature_key,
                provider=provider,
                model_id=model,
                status=status,
                latency_ms=latency_ms,
                cost_usd=cost,
                request_text=prompt,
                response_text=(
                    ""
                    if est is None
                    else f"estimated_cost_usd={est}; actual_cost_usd={cost}; estimated={'1' if tokens_estimated else '0'}"
                ),
                error_detail=error_detail,
                usage_id=row.id,
                prompt_version_id=prompt_version_id,
                ab_variant=ab_variant,
            )
        except Exception:
            pass
        if status == "success" and user_id and kind in ("tryon", "studio"):
            try:
                from accounts.models import User
                from subscriptions.services import record_morph_usage

                user = User.objects.filter(pk=user_id).first()
                if user:
                    record_morph_usage(user=user, kind=kind)
            except Exception:
                logger.exception("Subscription usage yozilmadi (user=%s kind=%s)", user_id, kind)
        elif status == "failed" and user_id and kind == "tryon":
            try:
                from subscriptions.flash_tryon import release_flash_reservation

                release_flash_reservation(user_id)
            except Exception:
                logger.exception("Flash try-on bandi yechilmadi (user=%s)", user_id)
        return row
    except Exception:
        logger.exception("AiGenerationUsage yozilmadi (user=%s kind=%s)", user_id, kind)
        return None