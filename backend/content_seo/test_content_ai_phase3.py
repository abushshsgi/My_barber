from decimal import Decimal
from unittest.mock import patch

from django.test import TestCase, override_settings
from rest_framework.test import APITestCase

from accounts.admin_auth import AdminPrincipal
from accounts.models import AdminAccount
from content_seo.models import BrandKnowledgeEntry, ContentAiJob, SeoArticle
from content_seo.services.brand_knowledge import seed_verified_brand_knowledge
from content_seo.services.content_ai.budget import estimate_reserve_usd, reserve_budget, release_budget_reservation
from content_seo.services.content_ai.queue import should_run_async
from content_seo.services.content_ai.validation import validate_result_payload


class ContentAiValidationTests(TestCase):
    def test_editorial_review_schema(self):
        self.assertEqual(validate_result_payload("editorial_review", {"issues": []}), "")
        self.assertIn("invalid", validate_result_payload("editorial_review", {}))

    def test_headline_schema(self):
        self.assertEqual(validate_result_payload("generate_headline", {"headline": "X", "variants": []}), "")


@override_settings(CONTENT_AI_FIXTURE_MODE=True, CONTENT_AI_FORCE_SYNC=True)
class ContentAiEnqueueTests(APITestCase):
    def setUp(self):
        self.admin = AdminAccount.objects.create(email="p3-admin@test.uz", password="secret")
        self.client.force_authenticate(user=AdminPrincipal(self.admin))
        self.article = SeoArticle.objects.create(
            slug="p3-article",
            locale="uz",
            title="Phase 3",
            content="# body",
        )
        seed_verified_brand_knowledge()

    def test_async_disabled_in_fixture_mode(self):
        self.assertFalse(should_run_async())

    def test_generate_headline_fixture(self):
        res = self.client.post(
            f"/api/v1/admin/content/articles/{self.article.id}/ai/jobs/create/",
            {"operation": "generate_headline"},
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.json()["status"], ContentAiJob.Status.COMPLETED)

    def test_idempotent_enqueue(self):
        key = "idem-test-1"
        for _ in range(2):
            res = self.client.post(
                f"/api/v1/admin/content/articles/{self.article.id}/ai/jobs/create/",
                {"operation": "summarize", "idempotency_key": key},
                format="json",
            )
            self.assertEqual(res.status_code, 201)
        self.assertEqual(
            ContentAiJob.objects.filter(article=self.article, idempotency_key=key).count(),
            1,
        )

    def test_cancel_queued_job(self):
        job = ContentAiJob.objects.create(
            article=self.article,
            source_revision=self.article.content_revision,
            operation=ContentAiJob.Operation.SEO_ASSIST,
            status=ContentAiJob.Status.QUEUED,
            budget_reserved_usd=Decimal("0.01"),
        )
        res = self.client.post(f"/api/v1/admin/content/ai/jobs/{job.id}/cancel/")
        self.assertEqual(res.status_code, 200)
        job.refresh_from_db()
        self.assertEqual(job.status, ContentAiJob.Status.CANCELLED)

    def test_social_draft_ai_fixture(self):
        draft_res = self.client.post(
            "/api/v1/admin/content/social/",
            {"platform": "telegram", "locale": "uz"},
            format="json",
        )
        self.assertEqual(draft_res.status_code, 201)
        draft_id = draft_res.json()["id"]
        gen = self.client.post(f"/api/v1/admin/content/social/{draft_id}/generate/")
        self.assertEqual(gen.status_code, 201, gen.content)
        self.assertEqual(gen.json()["operation"], ContentAiJob.Operation.AD_COPY)
        self.assertEqual(gen.json()["status"], ContentAiJob.Status.COMPLETED)
        detail = self.client.get(f"/api/v1/admin/content/social/{draft_id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertIn("telegram", detail.json()["body"].lower())

    def test_brand_knowledge_api(self):
        res = self.client.get("/api/v1/admin/content/brand/")
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(len(res.json()["entries"]), 1)

    def test_ai_jobs_health(self):
        res = self.client.get("/api/v1/admin/content/ai/jobs/health/")
        self.assertEqual(res.status_code, 200)
        self.assertIn("enabled", res.json())

    def test_ai_jobs_recent_list(self):
        res = self.client.get("/api/v1/admin/content/ai/jobs/recent/?limit=5")
        self.assertEqual(res.status_code, 200)
        self.assertIsInstance(res.json(), list)

    def test_retry_failed_job(self):
        job = ContentAiJob.objects.create(
            article=self.article,
            source_revision=self.article.content_revision,
            operation=ContentAiJob.Operation.SEO_ASSIST,
            status=ContentAiJob.Status.FAILED,
            error_message="provider_http: timeout",
        )
        res = self.client.post(f"/api/v1/admin/content/ai/jobs/{job.id}/retry/")
        self.assertEqual(res.status_code, 200, res.content)
        job.refresh_from_db()
        self.assertIn(
            job.status,
            {ContentAiJob.Status.COMPLETED, ContentAiJob.Status.QUEUED, ContentAiJob.Status.RUNNING},
        )


class BudgetReservationTests(TestCase):
    @override_settings(CONTENT_AI_DAILY_BUDGET_USD="100")
    def test_reserve_and_release(self):
        amt = estimate_reserve_usd("seo_assist")
        reserved = reserve_budget(amt)
        self.assertEqual(reserved, amt)
        release_budget_reservation(amt)