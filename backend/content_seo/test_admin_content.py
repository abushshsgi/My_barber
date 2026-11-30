from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.admin_auth import AdminPrincipal
from accounts.models import AdminAccount
from content_seo.models import SeoArticle, SeoArticleRevision, SeoValidationRun


class AdminContentStudioTests(APITestCase):
    def setUp(self):
        self.admin = AdminAccount.objects.create(email="content-admin@test.uz", password="secret")
        self.article, _ = SeoArticle.objects.update_or_create(
            slug="virtual-soch-turmagini-sinab-korish",
            locale="uz",
            defaults={
                "title": "Virtual try-on",
                "seo_title": "Virtual try-on | MySaloon",
                "meta_description": "Try on haircuts with Morf AI.",
                "excerpt": "Excerpt",
                "content": "# Virtual try-on\n\nGuide body.",
                "cover_image_path": "https://mysaloon.uz/hairstyles/men/personas/irland/french-crop.webp",
                "cover_alt": "French crop example",
                "category": "morf-ai",
                "status": SeoArticle.Status.DRAFT,
                "workflow_status": SeoArticle.WorkflowStatus.DRAFT,
            },
        )

    def test_overview_requires_admin(self):
        anon = self.client.get("/api/v1/admin/content/overview/")
        self.assertIn(anon.status_code, (401, 403))

    def _auth(self):
        self.client.force_authenticate(user=AdminPrincipal(self.admin))

    def test_overview_returns_real_counts(self):
        self._auth()
        res = self.client.get("/api/v1/admin/content/overview/")
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(res.data["locale_versions"], 1)
        self.assertIn("article_topics", res.data)

    def test_publish_requires_approval(self):
        self._auth()
        res = self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/publish/")
        self.assertEqual(res.status_code, 400)

    def test_publish_after_approve(self):
        self._auth()
        self.client.post(
            f"/api/v1/admin/content/articles/{self.article.id}/workflow/",
            {"action": "submit_review"},
            format="json",
        )
        self.client.post(
            f"/api/v1/admin/content/articles/{self.article.id}/workflow/",
            {"action": "approve"},
            format="json",
        )
        res = self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/publish/")
        self.assertEqual(res.status_code, 200, res.content)
        self.article.refresh_from_db()
        self.assertEqual(self.article.status, SeoArticle.Status.PUBLISHED)
        public = self.client.get(
            f"/api/v1/content/articles/{self.article.slug}/?locale=uz"
        )
        # Authenticated admin client — use fresh anonymous client for public API
        from rest_framework.test import APIClient

        pub = APIClient().get(f"/api/v1/content/articles/{self.article.slug}/?locale=uz")
        self.assertEqual(pub.status_code, 200)

    def test_patch_conflict_revision(self):
        self._auth()
        current = self.article.content_revision
        res = self.client.patch(
            f"/api/v1/admin/content/articles/{self.article.id}/",
            {"excerpt": "Updated", "expected_revision": current + 99},
            format="json",
        )
        self.assertEqual(res.status_code, 409)

    def test_unpublish(self):
        self._auth()
        self.article.status = SeoArticle.Status.PUBLISHED
        self.article.published_at = timezone.now()
        self.article.workflow_status = SeoArticle.WorkflowStatus.APPROVED
        self.article.save()
        res = self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/unpublish/")
        self.assertEqual(res.status_code, 200)
        self.article.refresh_from_db()
        self.assertEqual(self.article.status, SeoArticle.Status.DRAFT)

    def test_patch_persists_revision_in_database(self):
        self._auth()
        before = SeoArticleRevision.objects.filter(article=self.article).count()
        rev = self.article.content_revision
        res = self.client.patch(
            f"/api/v1/admin/content/articles/{self.article.id}/",
            {"excerpt": "Persisted excerpt", "expected_revision": rev},
            format="json",
        )
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(SeoArticleRevision.objects.filter(article=self.article).count(), before + 1)
        self.article.refresh_from_db()
        self.assertEqual(self.article.excerpt, "Persisted excerpt")

    def test_seo_run_persisted_via_api(self):
        self._auth()
        res = self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/seo/run/")
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(SeoValidationRun.objects.filter(article=self.article).count(), 1)

    def test_published_edit_does_not_change_public_api_until_republish(self):
        self._auth()
        self.article.seo_title = "Live SEO"
        self.article.title = "Live Title"
        self.article.meta_description = "Live meta description for tests."
        self.article.content = "# Live\n\nBody"
        self.article.cover_alt = "alt"
        self.article.save()
        self.client.post(
            f"/api/v1/admin/content/articles/{self.article.id}/workflow/",
            {"action": "approve"},
            format="json",
        )
        pub = self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/publish/")
        self.assertEqual(pub.status_code, 200, pub.content)
        from rest_framework.test import APIClient

        public_before = APIClient().get(
            f"/api/v1/content/articles/{self.article.slug}/?locale=uz"
        )
        self.assertEqual(public_before.status_code, 200)
        self.assertEqual(public_before.json()["title"], "Live Title")
        self.article.refresh_from_db()
        edit = self.client.patch(
            f"/api/v1/admin/content/articles/{self.article.id}/",
            {"title": "Unapproved Title", "expected_revision": self.article.content_revision},
            format="json",
        )
        self.assertEqual(edit.status_code, 200)
        public_after = APIClient().get(f"/api/v1/content/articles/{self.article.slug}/?locale=uz")
        self.assertEqual(public_after.json()["title"], "Live Title")
        self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/unpublish/")

    def test_reject_workflow_from_in_review(self):
        self._auth()
        self.article.workflow_status = SeoArticle.WorkflowStatus.IN_REVIEW
        self.article.save()
        res = self.client.post(
            f"/api/v1/admin/content/articles/{self.article.id}/workflow/",
            {"action": "reject"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.article.refresh_from_db()
        self.assertEqual(self.article.workflow_status, SeoArticle.WorkflowStatus.DRAFT)