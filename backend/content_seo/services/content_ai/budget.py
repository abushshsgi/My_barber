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