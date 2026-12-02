from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.admin_auth import AdminPrincipal
from accounts.models import AdminAccount
from ai.models import AiStyleHistoryEntry, MorphAiGenerationEntry
from media_store.utils import save_media_bytes

User = get_user_model()
TINY_JPEG = b"\xff\xd8\xff\xd9"


@override_settings(
    SECRET_KEY="test-admin-gallery-media",
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "admin-gallery-tests",
        }
    },
)
class AdminMorphGalleryMediaTests(TestCase):
    def setUp(self):
        admin = AdminAccount.objects.create(email="admin-gallery@test.uz", password="secret")
        self.client = APIClient()
        self.client.force_authenticate(user=AdminPrincipal(admin))
        self.user = User.objects.create_user(
            username="gallery-owner@test.local",
            email="gallery-owner@test.local",
            phone="+998901122334",
            password="unused",
        )
        save_media_bytes(
            "ai-style/history/2026/12/entry-test.jpg",
            TINY_JPEG,
            content_type="image/jpeg",
        )
        save_media_bytes(
            "ai-style/generations/2026/12/after-test.jpg",
            TINY_JPEG,
            content_type="image/jpeg",
        )
        hist_blob = SimpleUploadedFile(
            "entry-test.jpg", TINY_JPEG, content_type="image/jpeg"
        )
        AiStyleHistoryEntry.objects.create(
            user=self.user,
            source="gallery",
            photo=hist_blob,
        )
        gen_blob = SimpleUploadedFile(
            "after-test.jpg", TINY_JPEG, content_type="image/jpeg"
        )
        MorphAiGenerationEntry.objects.create(
            user=self.user,
            style_id="men-mid-fade",
            title="Test",
            after_photo=gen_blob,
        )

    def test_gallery_preview_urls_are_signed(self):
        res = self.client.get("/api/v1/admin/morph-ai/gallery/?limit=20")
        self.assertEqual(res.status_code, 200)
        items = res.json().get("items") or []
        self.assertGreaterEqual(len(items), 2)
        for item in items:
            if item.get("photo_missing"):
                continue
            url = item.get("photo_url") or ""
            self.assertIn("pmac=", url, msg=item.get("kind"))
            self.assertIn("puid=", url)
            self.assertIn("pexp=", url)

    def test_gallery_list_urls_are_signed(self):
        res = self.client.get("/api/v1/admin/morph-ai/list/gallery/?page=1&page_size=40")
        self.assertEqual(res.status_code, 200)
        rows = res.json().get("results") or []
        self.assertGreaterEqual(len(rows), 2)
        for row in rows:
            if row.get("photo_missing"):
                continue
            url = row.get("photo_url") or ""
            self.assertIn("pmac=", url)

    def test_unsigned_private_media_still_denied_for_anonymous(self):
        res = self.client.get("/api/v1/admin/morph-ai/gallery/?limit=5")
        self.assertEqual(res.status_code, 200)
        item = next(i for i in res.json()["items"] if not i.get("photo_missing"))
        raw = (item.get("photo_url") or "").split("?", 1)[0]
        anon = APIClient()
        media = anon.get(raw)
        self.assertIn(media.status_code, (401, 403, 404))