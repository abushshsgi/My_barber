from rest_framework.test import APITestCase

from accounts.admin_auth import AdminPrincipal
from accounts.models import AdminAccount
from content_seo.models import ContentAiJob, SeoArticle


class ContentAiMockTests(APITestCase):
    def setUp(self):
        self.admin = AdminAccount.objects.create(email="ai-admin@test.uz", password="secret")
        self.client.force_authenticate(user=AdminPrincipal(self.admin))
        self.article = SeoArticle.objects.create(
            slug="ai-mock-article",
            locale="uz",
            title="AI test",
            seo_title="AI test",
            meta_description="short",
            content="No heading here",
        )

    def test_editorial_review_persists_job_and_issues(self):
        res = self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/ai/review/")
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(ContentAiJob.objects.filter(article=self.article).count(), 1)
        job = ContentAiJob.objects.get(article=self.article)
        self.assertEqual(job.provider, "mock")
        self.assertGreaterEqual(job.review_issues.count(), 1)

    def test_stale_after_article_edit(self):
        self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/ai/review/")
        job = ContentAiJob.objects.get(article=self.article)
        self.assertFalse(job.is_stale)
        self.client.patch(
            f"/api/v1/admin/content/articles/{self.article.id}/",
            {"excerpt": "Updated", "expected_revision": self.article.content_revision},
            format="json",
        )
        job.refresh_from_db()
        self.assertTrue(job.is_stale)

    def test_issue_reject(self):
        self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/ai/review/")
        issue = ContentAiJob.objects.get(article=self.article).review_issues.first()
        res = self.client.post(
            f"/api/v1/admin/content/ai/issues/{issue.id}/action/",
            {"action": "reject"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        issue.refresh_from_db()
        self.assertEqual(issue.resolution_status, "rejected")