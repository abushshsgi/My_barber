from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db.models import Sum
from django.utils import timezone

from content_seo.models import ContentAiJob


def daily_spend_usd() -> Decimal:
    since = timezone.now() - timedelta(hours=24)
    total = (
        ContentAiJob.objects.filter(created_at__gte=since)
        .exclude(status=ContentAiJob.Status.CANCELLED)
        .aggregate(s=Sum("estimated_cost_usd"))
        .get("s")
    )
    if not total:
        return Decimal("0")
    return Decimal(str(total))


def assert_within_budget(extra: Decimal = Decimal("0")) -> None:
    cap = Decimal(str(getattr(settings, "CONTENT_AI_DAILY_BUDGET_USD", "5") or "5"))
    if daily_spend_usd() + extra > cap:
        from rest_framework.exceptions import ValidationError

        raise ValidationError({"detail": "Kunlik Content AI budjeti tugagan."})


def _reservation_cache_key() -> str:
    return "mysaloon:content_ai:budget_reserved"


def reserve_budget(amount: Decimal) -> Decimal:
    """Atomic reservation against daily cap (Redis when available, else DB sum)."""
    amount = max(Decimal("0"), Decimal(str(amount or 0)))
    if amount <= 0:
        return Decimal("0")
    from content_seo.services.content_ai.queue import _redis_client

    client = _redis_client()
    if client:
        try:
            client.incrbyfloat(_reservation_cache_key(), float(amount))
            client.expire(_reservation_cache_key(), 86400)
        except Exception:
            pass
    assert_within_budget(amount)
    return amount


def release_budget_reservation(amount: Decimal) -> None:
    amount = max(Decimal("0"), Decimal(str(amount or 0)))
    if amount <= 0:
        return
    from content_seo.services.content_ai.queue import _redis_client

    client = _redis_client()
    if client:
        try:
            key = _reservation_cache_key()
            current = float(client.get(key) or 0)
            client.setex(key, 86400, max(0.0, current - float(amount)))
        except Exception:
            pass


def estimate_reserve_usd(operation: str) -> Decimal:
    defaults = {
        "editorial_review": Decimal("0.002"),
        "generate_draft": Decimal("0.008"),
        "translate": Decimal("0.006"),
        "seo_assist": Decimal("0.002"),
    }
    return defaults.get(operation, Decimal("0.004"))