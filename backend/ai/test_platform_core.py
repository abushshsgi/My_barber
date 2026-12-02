from decimal import Decimal
from unittest.mock import patch

from django.test import TestCase

from accounts.admin_auth import AdminPrincipal
from accounts.models import AdminAccount
from ai.models import AiGenerationUsage, MorphAiSettings
from ai.platform.constants import FEATURE_TRYON
from ai.platform.models import AiFeatureBudget, AiPromptTemplate, AiPromptVersion, AiProviderModel
from ai.platform.redact import redact_text
from ai.platform.runtime import (
    assert_feature_budget,
    ensure_default_registry,
    resolve_prompt_override,
    resolve_provider_model,
    write_audit_log,
)
from ai.services.runware_tryon import PRUNA_TRYON_MODEL, resolved_tryon_model
from rest_framework.test import APIClient


class AiPlatformRuntimeTests(TestCase):
    def setUp(self):
        ensure_default_registry()
        MorphAiSettings.load()

    def test_preferred_model_reaches_tryon_resolution(self):
        s = MorphAiSettings.load()
        s.preferred_model = PRUNA_TRYON_MODEL
        s.save()
        self.assertEqual(resolve_provider_model(FEATURE_TRYON), PRUNA_TRYON_MODEL)
        self.assertEqual(resolved_tryon_model(), PRUNA_TRYON_MODEL)

    def test_prompt_registry_ab_reaches_override(self):
        tmpl, _ = AiPromptTemplate.objects.get_or_create(
            feature_key=FEATURE_TRYON,
            slug="tryon-ab-test",
            defaults={"title": "Try-on AB test"},
        )
        v1 = AiPromptVersion.objects.create(template=tmpl, version=1, body="REGISTRY-PROMPT-A", is_active=True)
        v2 = AiPromptVersion.objects.create(template=tmpl, version=2, body="REGISTRY-PROMPT-B", is_active=False)
        tmpl.active_version = v1
        tmpl.ab_enabled = True
        tmpl.ab_version_b = v2
        tmpl.ab_traffic_percent_b = 100
        tmpl.save()
        with patch("ai.platform.runtime.random.randint", return_value=100):
            text, variant, vid = resolve_prompt_override(FEATURE_TRYON)
        self.assertEqual(variant, "B")
        self.assertIn("REGISTRY-PROMPT-B", text)
        self.assertEqual(vid, v2.id)

    def test_feature_budget_enforce_concurrent_safety(self):
        AiFeatureBudget.objects.create(
            feature_key=FEATURE_TRYON,
            daily_budget_usd=Decimal("1.00"),
            budget_enforce=True,
        )
        AiGenerationUsage.objects.create(
            kind="tryon",
            status="success",
            provider="runware",
            model=PRUNA_TRYON_MODEL,
            cost_usd=Decimal("0.95"),
        )
        assert_feature_budget(FEATURE_TRYON, extra_cost=Decimal("0.01"))
        from rest_framework.exceptions import ValidationError

        with self.assertRaises(ValidationError):
            assert_feature_budget(FEATURE_TRYON, extra_cost=Decimal("0.10"))

    def test_max_concurrent_uses_tryon_tasks_not_usage_latency(self):
        from ai.models import TryOnTask
        from ai.services.tryon_queue import STATUS_PROCESSING
        from accounts.models import User

        AiFeatureBudget.objects.create(
            feature_key=FEATURE_TRYON,
            daily_budget_usd=Decimal("10"),
            budget_enforce=True,
            max_concurrent=1,
        )
        user = User.objects.create_user(username="inflight1", email="inflight1@test.uz", password="x")
        TryOnTask.objects.create(
            id="job-inflight-1",
            user=user,
            status=STATUS_PROCESSING,
        )
        from rest_framework.exceptions import ValidationError

        with self.assertRaises(ValidationError):
            assert_feature_budget(FEATURE_TRYON)

    def test_feature_budget_enforce_blocks(self):
        AiFeatureBudget.objects.create(
            feature_key=FEATURE_TRYON,
            daily_budget_usd=Decimal("0.01"),
            budget_enforce=True,
        )
        AiGenerationUsage.objects.create(
            kind="tryon",
            status="success",
            provider="runware",
            model=PRUNA_TRYON_MODEL,
            cost_usd=Decimal("0.02"),
        )
        from rest_framework.exceptions import ValidationError

        with self.assertRaises(ValidationError):
            assert_feature_budget(FEATURE_TRYON)

    def test_audit_log_redacts_secrets(self):
        row = write_audit_log(
            feature_key=FEATURE_TRYON,
            provider="runware",
            model_id=PRUNA_TRYON_MODEL,
            status="success",
            request_text="api_key=supersecretkey1234567890abcd",
            response_text="ok",
        )
        self.assertIsNotNone(row)
        self.assertIn("REDACTED", row.request_summary)
        self.assertNotIn("supersecretkey1234567890abcd", row.request_summary)

    def test_redact_strips_data_urls(self):
        self.assertIn("[REDACTED]", redact_text("data:image/png;base64," + "A" * 120))


class AdminAiControlApiTests(TestCase):
    def setUp(self):
        self.admin = AdminAccount.objects.create(email="ai-ctrl@test.uz", password="x")
        self.client = APIClient()
        self.client.force_authenticate(user=AdminPrincipal(self.admin))
        ensure_default_registry()

    def test_overview_lists_real_monitoring_fields(self):
        res = self.client.get("/api/v1/admin/ai-control/overview/")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIn("monitoring", body)
        self.assertIn("totals", body["monitoring"])

    def test_models_registry_not_empty(self):
        res = self.client.get("/api/v1/admin/ai-control/models/")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(len(res.json()) >= 1)
        self.assertTrue(any(r["provider"] == "runware" for r in res.json()))

    def test_feature_toggle_persists(self):
        res = self.client.patch(
            "/api/v1/admin/ai-control/features/",
            {"chat_enabled": False},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        s = MorphAiSettings.load()
        self.assertFalse(s.chat_enabled)

    @patch("ai.admin_views.admin_tryon_job_action", return_value={"ok": True, "job": {"status": "cancelled"}})
    def test_morph_queue_cancel_job_action(self, mock_action):
        res = self.client.post(
            "/api/v1/admin/morph-ai/queue/",
            {"action": "cancel_job", "job_id": "job-demo-1"},
            format="json",
        )
        self.assertEqual(res.status_code, 200, res.content)
        mock_action.assert_called_once_with("cancel_job", "job-demo-1")

    def test_morph_queue_unknown_action(self):
        res = self.client.post(
            "/api/v1/admin/morph-ai/queue/",
            {"action": "nope"},
            format="json",
        )
        self.assertEqual(res.status_code, 400)