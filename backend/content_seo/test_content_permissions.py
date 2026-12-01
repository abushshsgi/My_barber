from django.contrib.auth.hashers import make_password
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.admin_auth import AdminPrincipal
from accounts.models import AdminAccount
from content_seo.models import SeoArticle


class ContentRolePermissionTests(APITestCase):
    def setUp(self):
        self.article = SeoArticle.objects.create(
            slug="perm-test-article",
            locale="uz",
            title="Permission test",
            seo_title="Permission test | MySaloon",
            meta_description="Meta description for permission tests long enough.",
            content="# H\n\nBody",
            cover_alt="alt",
        )
        self.editor = AdminAccount.objects.create(
            email="content-editor@test.uz",
            password=make_password("secret"),
            content_role=AdminAccount.ContentRole.CONTENT_EDITOR,
        )
        self.publisher = AdminAccount.objects.create(
            email="content-publisher@test.uz",
            password=make_password("secret"),
            content_role=AdminAccount.ContentRole.PUBLISHER,
        )

    def _auth(self, account: AdminAccount):
        self.client.force_authenticate(user=AdminPrincipal(account))

    def test_editor_cannot_publish(self):
        self._auth(self.editor)
        self.article.workflow_status = SeoArticle.WorkflowStatus.APPROVED
        self.article.save()
        res = self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/publish/")
        self.assertEqual(res.status_code, 403)

    def test_publisher_can_publish_when_approved(self):
        self._auth(self.publisher)
        self.article.workflow_status = SeoArticle.WorkflowStatus.APPROVED
        self.article.approved_at = timezone.now()
        self.article.save(update_fields=["workflow_status", "approved_at", "updated_at"])
        res = self.client.post(f"/api/v1/admin/content/articles/{self.article.id}/publish/")
        self.assertEqual(res.status_code, 200, res.content)

    def test_anonymous_overview_forbidden(self):
        res = self.client.get("/api/v1/admin/content/overview/")
        self.assertIn(res.status_code, (401, 403))