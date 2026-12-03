from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.admin_auth import AdminPrincipal
from accounts.models import AdminAccount
from content_seo.models import SeoArticle


class EditorialMediaApiTests(APITestCase):
    def setUp(self):
        self.admin = AdminAccount.objects.create(
            email="media-test@mysaloon.test",
            password="MediaTest1!",
            content_role=AdminAccount.ContentRole.SUPER_ADMIN,
        )
        self.client.force_authenticate(user=AdminPrincipal(self.admin))
        SeoArticle.objects.create(
            slug="media-beacon",
            locale="uz",
            title="Beacon",
            status=SeoArticle.Status.PUBLISHED,
            published_at=timezone.now(),
        )

    def test_view_beacon_counts_once_per_visitor(self):
        body = {"locale": "uz", "visitor_key": "test-visitor-0001"}
        r1 = self.client.post("/api/v1/content/articles/media-beacon/view/", body, format="json")
        self.assertEqual(r1.status_code, 200)
        self.assertTrue(r1.json()["counted"])
        r2 = self.client.post("/api/v1/content/articles/media-beacon/view/", body, format="json")
        self.assertFalse(r2.json()["counted"])

    def test_admin_media_list_requires_auth(self):
        self.client.force_authenticate(user=None)
        res = self.client.get("/api/v1/admin/content/media/")
        self.assertIn(res.status_code, (401, 403))

    def test_admin_upload_rejects_non_image(self):
        upload = SimpleUploadedFile("x.txt", b"not-an-image", content_type="text/plain")
        res = self.client.post(
            "/api/v1/admin/content/media/",
            {"file": upload, "folder": "qa"},
            format="multipart",
        )
        self.assertEqual(res.status_code, 400)