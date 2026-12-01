"""Shared Hair Advisor test helpers — no subscription bypass in production code."""

from decimal import Decimal

from accounts.models import User
from subscriptions.models import UserSubscription
from subscriptions.plans import PLAN_PLUS
from subscriptions.services import activate_subscription


def grant_morph_care_entitlement(user: User) -> None:
    """PLUS plan — morph_care gate open for API integration tests."""
    activate_subscription(
        user=user,
        plan_code=PLAN_PLUS,
        source=UserSubscription.Source.ADMIN,
        price_uzs=Decimal("0"),
    )