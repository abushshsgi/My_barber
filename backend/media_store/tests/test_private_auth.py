from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.http import Http404
from django.test import RequestFactory, TestCase, override_settings
from django.utils import timezone

from ai.models import MorphAiGenerationEntry, MorphAiLookShare
from media_store.private_auth import authorize_private_media_request
from media_store.utils import save_media_bytes
from media_store.private_signing import append_private_media_auth, sign_private_media_query
from media_store.serve_helpers import is_private_media_path
from media_store.views import serve_media
from rest_framework.test import APIClient

User = get_user_model()


@override_settings(SECRET_KEY="test-private-media-key")
class PrivateMediaAuthTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="901555200@phone.mysaloon.local",
            email="901555200@phone.mysaloon.local",
            phone="+998901555200",
            password="unused",
        )
        self.other = User.objects.create_user(
            username="901555201@phone.mysaloon.local",
            email="901555201@phone.mysaloon.local",
            phone="+998901555201",
            password="unused",
        )
        blob = SimpleUploadedFile("after.jpg", b"\xff\xd8\xffowner-bytes", content_type="image/jpeg")
        self.entry = MorphAiGenerationEntry.objects.create(
            user=self.owner,
            style_id="men-mid-fade",
            title="Private",
            after_photo=blob,
        )
        self.rel = self.entry.after_photo.name
        save_media_bytes(self.rel, b"\xff\xd8\xffowner-bytes", content_type="image/jpeg")
        self.factory = RequestFactory()

    def test_generation_path_is_private(self):
        self.assertTrue(is_private_media_path(self.rel))

    def test_salon_cover_is_public(self):
        self.assertFalse(is_private_media_path("salons/covers/demo.webp"))

    def test_unauthorized_private_media_denied(self):
        req = self.factory.get(f"/media/{self.rel}")
        self.assertFalse(authorize_private_media_request(req, self.rel))

    def test_other_user_bearer_denied(self):
        from rest_framework_simplejwt.tokens import RefreshToken

        token = str(RefreshToken.for_user(self.other).access_token)
        req = self.factory.get(f"/media/{self.rel}", HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertFalse(authorize_private_media_request(req, self.rel))

    def test_owner_bearer_allowed(self):
        from rest_framework_simplejwt.tokens import RefreshToken

        token = str(RefreshToken.for_user(self.owner).access_token)
        req = self.factory.get(f"/media/{self.rel}", HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertTrue(authorize_private_media_request(req, self.rel))

    def test_signed_query_authorizes(self):
        params = sign_private_media_query(rel=self.rel, user_id=self.owner.pk)
        query = "&".join(f"{k}={v}" for k, v in params.items())
        req = self.factory.get(f"/media/{self.rel}?{query}")
        req.META["QUERY_STRING"] = query
        self.assertTrue(authorize_private_media_request(req, self.rel))

    def test_cross_user_signed_query_denied_without_grant(self):
        params = sign_private_media_query(rel=self.rel, user_id=self.other.pk)
        query = "&".join(f"{k}={v}" for k, v in params.items())
        req = self.factory.get(f"/media/{self.rel}?{query}")
        req.META["QUERY_STRING"] = query
        self.assertFalse(authorize_private_media_request(req, self.rel))

    @override_settings(
        CACHES={
            "default": {
                "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
                "LOCATION": "private-media-grant-test",
            }
        }
    )
    def test_ephemeral_grant_via_append_auth(self):
        rel = "ai-style/tryon-results/2026/11/ephemeral.jpg"
        save_media_bytes(rel, b"ephemeral-bytes", content_type="image/jpeg")
        url = append_private_media_auth(
            f"https://api.example/media/{rel}",
            rel=rel,
            user_id=self.owner.pk,
        )
        query = url.split("?", 1)[1]
        req = self.factory.get(f"/media/{rel}?{query}")
        req.META["QUERY_STRING"] = query
        self.assertTrue(authorize_private_media_request(req, rel))

    def test_expired_signed_query_denied(self):
        params = sign_private_media_query(rel=self.rel, user_id=self.owner.pk)
        params["pexp"] = str(int(timezone.now().timestamp()) - 60)
        query = "&".join(f"{k}={v}" for k, v in params.items())
        req = self.factory.get(f"/media/{self.rel}?{query}")
        req.META["QUERY_STRING"] = query
        self.assertFalse(authorize_private_media_request(req, self.rel))

    def test_serve_media_returns_404_without_auth(self):
        req = self.factory.get(f"/media/{self.rel}")
        with self.assertRaises(Http404):
            serve_media(req, self.rel)

    def test_serve_media_returns_bytes_for_owner_signed_url(self):
        params = sign_private_media_query(rel=self.rel, user_id=self.owner.pk)
        query = "&".join(f"{k}={v}" for k, v in params.items())
        req = self.factory.get(f"/media/{self.rel}?{query}")
        req.META["QUERY_STRING"] = query
        response = serve_media(req, self.rel)
        self.assertEqual(response.status_code, 200)
        body = b"".join(response.streaming_content) if hasattr(response, "streaming_content") else response.content
        self.assertIn(b"owner-bytes", body)

    def test_tryon_card_webp_private(self):
        rel = "ai-style/tryon-results/2026/11/abc_card.webp"
        self.assertTrue(is_private_media_path(rel))

    def test_share_media_public_when_row_exists(self):
        after = SimpleUploadedFile("after.jpg", b"share", content_type="image/jpeg")
        share = MorphAiLookShare.objects.create(after_photo=after, style_id="men-mid-fade")
        rel = share.after_photo.name
        save_media_bytes(rel, b"share", content_type="image/jpeg")
        req = self.factory.get(f"/media/{rel}")
        self.assertTrue(authorize_private_media_request(req, rel))
        response = serve_media(req, rel)
        self.assertEqual(response.status_code, 200)

    def test_revoked_share_media_denied(self):
        after = SimpleUploadedFile("after.jpg", b"share", content_type="image/jpeg")
        share = MorphAiLookShare.objects.create(after_photo=after, style_id="men-mid-fade")
        rel = share.after_photo.name
        save_media_bytes(rel, b"share", content_type="image/jpeg")
        share.delete()
        req = self.factory.get(f"/media/{rel}")
        self.assertFalse(authorize_private_media_request(req, rel))

    def test_append_auth_adds_query_params(self):
        url = append_private_media_auth(
            f"https://api.example/media/{self.rel}",
            rel=self.rel,
            user_id=self.owner.pk,
        )
        self.assertIn("pmac=", url)
        self.assertIn("puid=", url)

    def test_generation_api_urls_include_signature(self):
        client = APIClient()
        client.force_authenticate(user=self.owner)
        response = client.get("/api/v1/ai/generations/")
        self.assertEqual(response.status_code, 200)
        row = response.data[0]
        self.assertIn("pmac=", row["after_url"])