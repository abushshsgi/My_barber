from decimal import Decimal

from django.test import TestCase
from django.utils import timezone

from ai.models import AiGenerationUsage, MorphAiSettings
from ai.morph_ops import build_budget_status, check_user_can_generate, morph_daily_budget_block_message


class MorphBudgetEnforcementTests(TestCase):
    def test_runtime_blocks_when_budget_enforced_and_cap_reached(self):
        s = MorphAiSettings.load()
        s.daily_budget_usd = Decimal("1.0000")
        s.budget_enforce = True
        s.tryon_enabled = True
        s.analyze_enabled = True
        s.save()
        AiGenerationUsage.objects.create(
            kind="tryon",
            status="success",
            provider="runware",
            model="prunaai:2@1",
            cost_usd=Decimal("1.50"),
            total_tokens=0,
            created_at=timezone.now(),
        )
        msg = morph_daily_budget_block_message()
        self.assertIsNotNone(msg)
        blocked = check_user_can_generate(user_id=1, kind="tryon")
        self.assertIsNotNone(blocked)
        status = build_budget_status()
        self.assertTrue(status["period"]["blocked"])

    def test_no_block_when_enforce_off(self):
        s = MorphAiSettings.load()
        s.daily_budget_usd = Decimal("0.0100")
        s.budget_enforce = False
        s.save()
        AiGenerationUsage.objects.create(
            kind="analyze",
            status="success",
            provider="gemini",
            model="gemini",
            cost_usd=Decimal("1.00"),
            total_tokens=100,
        )
        self.assertIsNone(morph_daily_budget_block_message())