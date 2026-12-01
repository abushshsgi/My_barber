from django.test import override_settings
from rest_framework.test import APITestCase

from accounts.admin_auth import AdminPrincipal
from accounts.models import AdminAccount
from content_seo.models import ContentAiJob, SeoArticle


@override_settings(CONTENT_AI_FIXTURE_MODE=True)
class ContentAiFixtureTests(APITestCase):
    def setUp(self):
        self.admin = AdminAccount.objects.create(email="ai-admin@test.uz", password="secret")
        self.client.force_authenticate(user=AdminPrincipal(self.admin))
        self.article = SeoArticle.objects.create(
            slug="ai-fixture-article",
            locale="uz",
            title="AI test",
            seo_title="AI test",
            meta_description="short",
            content="No heading here",
        )

    def test_editorial_review_persists_job_and_issues(self):
        res = self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/ai/review/")
        self.assertEqual(res.status_code, 201, res.content)
        job = ContentAiJob.objects.get(article=self.article)
        self.assertEqual(job.provider, "fixture")
        self.assertGreaterEqual(job.review_issues.count(), 1)

    def test_generate_outline_job(self):
        res = self.client.post(
            f"/api/v1/admin/content/articles/{self.article.id}/ai/jobs/create/",
            {"operation": "generate_outline"},
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.content)
        self.assertIn("outline", res.json()["result_payload"])

    def test_stale_after_article_edit(self):
        self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/ai/review/")
        job = ContentAiJob.objects.get(article=self.article)
        self.client.patch(
            f"/api/v1/admin/content/articles/{self.article.id}/",
            {"excerpt": "Updated", "expected_revision": self.article.content_revision},
            format="json",
        )
        job.refresh_from_db()
        self.assertTrue(job.is_stale)

    def test_provider_unavailable_without_fixture(self):
        import os
        from unittest.mock import patch

        env = {"MYSALOON_FORCE_SQLITE_TESTS": "", "MYSALOON_QA_ISOLATED": ""}
        with patch.dict(os.environ, env, clear=False), override_settings(
            CONTENT_AI_FIXTURE_MODE=False,
            CONTENT_AI_MOCK_ONLY=True,
            DEBUG=False,
            GEMINI_API_KEY="",
        ):
            res = self.client.post(
                f"/api/v1/admin/content/articles/{self.article.id}/ai/jobs/create/",
                {"operation": "seo_assist"},
                format="json",
            )
            self.assertEqual(res.status_code, 400)