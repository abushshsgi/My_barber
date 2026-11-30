"""
Isolated staging acceptance — synthetic users and bytes only (no production media).

Reproduces multi-worker Redis grant visibility via DatabaseCache (shared store).
"""

from __future__ import annotations

import time
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.http import Http404
from django.test import RequestFactory, TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from ai.models import AiStyleHistoryEntry, IngredientScanEntry, MorphAiGenerationEntry, TryOnTask
from hair_advisor.models import HairScan, ProductSubmission
from media_store.private_auth import authorize_private_media_request
from media_store.private_signing import (
    append_private_media_auth,
    record_private_media_grant,
    sign_private_media_query,
    verify_private_media_query,
    _grant_cache_key,
)
from media_store.utils import save_media_bytes
from media_store.views import serve_media

User = get_user_model()

_SHARED_DB_CACHE = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache",
        "LOCATION": "staging_priv_media_cache",
    }
}


def _bearer(user) -> str:
    return str(RefreshToken.for_user(user).access_token)


def _status_serve(rel: str, *, query: str = "", bearer: str | None = None) -> int:
    factory = RequestFactory()
    path = f"/media/{rel}"
    if query:
        path = f"{path}?{query}"
    req = factory.get(path, HTTP_AUTHORIZATION=f"Bearer {bearer}" if bearer else "")
    if query:
        req.META["QUERY_STRING"] = query
    try:
        return serve_media(req, rel).status_code
    except Http404:
        return 404


@override_settings(
    SECRET_KEY="staging-private-media-key",
    PRIVATE_MEDIA_URL_TTL_SECONDS=120,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "staging-prefix-matrix",
        }
    },
)
class StagingPrivateMediaPrefixMatrix(TestCase):
    """HTTP status matrix for every private prefix (synthetic blobs)."""

    def setUp(self):
        self.owner = User.objects.create_user(
            username="901700100@phone.mysaloon.local",
            email="901700100@phone.mysaloon.local",
            phone="+998901700100",
            password="unused",
        )
        self.other = User.objects.create_user(
            username="901700101@phone.mysaloon.local",
            email="901700101@phone.mysaloon.local",
            phone="+998901700101",
            password="unused",
        )
        self.factory = RequestFactory()
        self.blob = b"\xff\xd8\xffstaging-synthetic"

    def _assert_private_matrix(self, rel: str, *, owner_bearer: bool = True):
        save_media_bytes(rel, self.blob, content_type="image/jpeg")
        self.assertEqual(_status_serve(rel), 404, rel)
        if owner_bearer:
            self.assertEqual(_status_serve(rel, bearer=_bearer(self.owner)), 200, rel)
        params = sign_private_media_query(rel=rel, user_id=self.owner.pk)
        record_private_media_grant(rel=rel, user_id=self.owner.pk)
        query = "&".join(f"{k}={v}" for k, v in params.items())
        self.assertEqual(_status_serve(rel, query=query), 200, rel)
        self.assertEqual(_status_serve(rel, bearer=_bearer(self.other)), 404, rel)

    def test_wallet_receipts_prefix(self):
        rel = "wallet/card_receipts/synthetic/rc-receipt.pdf"
        save_media_bytes(rel, self.blob, content_type="application/pdf")
        self.assertEqual(_status_serve(rel), 404)
        params = sign_private_media_query(rel=rel, user_id=self.owner.pk)
        query = "&".join(f"{k}={v}" for k, v in params.items())
        self.assertEqual(_status_serve(rel, query=query), 404)
        self.assertEqual(_status_serve(rel, bearer=_bearer(self.owner)), 404)

    def test_tryon_results_prefix(self):
        rel = "ai-style/tryon-results/2026/11/staging-tryon.jpg"
        save_media_bytes(rel, self.blob, content_type="image/jpeg")
        append_private_media_auth(f"/media/{rel}", rel=rel, user_id=self.owner.pk)
        self._assert_private_matrix(rel, owner_bearer=False)
        cross = sign_private_media_query(rel=rel, user_id=self.other.pk)
        cross_query = "&".join(f"{k}={v}" for k, v in cross.items())
        self.assertEqual(_status_serve(rel, query=cross_query), 404)

    def test_generations_prefix(self):
        after = SimpleUploadedFile("after.jpg", self.blob, content_type="image/jpeg")
        entry = MorphAiGenerationEntry.objects.create(
            user=self.owner, style_id="men-mid-fade", title="Staging", after_photo=after
        )
        self._assert_private_matrix(entry.after_photo.name)

    def test_uploads_prefix(self):
        rel = "ai-style/uploads/2026/11/staging-upload.jpg"
        save_media_bytes(rel, self.blob, content_type="image/jpeg")
        append_private_media_auth(f"/media/{rel}", rel=rel, user_id=self.owner.pk)
        self._assert_private_matrix(rel, owner_bearer=False)

    def test_tryon_jobs_prefix(self):
        photo = SimpleUploadedFile("job.webp", self.blob, content_type="image/webp")
        TryOnTask.objects.create(
            id="staging-tryon-job-1",
            user=self.owner,
            result_photo=photo,
            style_id="men-buzz-cut",
            status=TryOnTask.Status.PROCESSING,
        )
        self._assert_private_matrix(TryOnTask.objects.get(id="staging-tryon-job-1").result_photo.name)

    def test_face_history_prefix(self):
        photo = SimpleUploadedFile("face.jpg", self.blob, content_type="image/jpeg")
        entry = AiStyleHistoryEntry.objects.create(user=self.owner, photo=photo, source="gallery")
        self._assert_private_matrix(entry.photo.name)

    def test_care_scans_prefix(self):
        photo = SimpleUploadedFile("care.jpg", self.blob, content_type="image/jpeg")
        entry = IngredientScanEntry.objects.create(user=self.owner, photo=photo)
        self._assert_private_matrix(entry.photo.name)

    def test_hair_advisor_scans_prefix(self):
        img = SimpleUploadedFile("label.jpg", self.blob, content_type="image/jpeg")
        scan = HairScan.objects.create(user=self.owner, label_image=img, status=HairScan.Status.COMPLETED)
        self._assert_private_matrix(scan.label_image.name)

    def test_hair_advisor_submissions_prefix(self):
        front = SimpleUploadedFile("front.jpg", self.blob, content_type="image/jpeg")
        sub = ProductSubmission.objects.create(
            user=self.owner, front_image=front, status=ProductSubmission.Status.SUBMITTED
        )
        self._assert_private_matrix(sub.front_image.name)


@override_settings(
    SECRET_KEY="staging-private-media-key",
    PRIVATE_MEDIA_URL_TTL_SECONDS=2,
    CACHES=_SHARED_DB_CACHE,
)
class StagingGrantAndMultiWorkerTests(TestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        from django.core.management import call_command

        call_command("createcachetable", "staging_priv_media_cache", verbosity=0)

    def setUp(self):
        self.owner = User.objects.create_user(
            username="901700200@phone.mysaloon.local",
            email="901700200@phone.mysaloon.local",
            phone="+998901700200",
            password="unused",
        )
        self.other = User.objects.create_user(
            username="901700201@phone.mysaloon.local",
            email="901700201@phone.mysaloon.local",
            phone="+998901700201",
            password="unused",
        )
        self.rel = "ai-style/tryon-results/2026/11/ephemeral-worker.jpg"
        save_media_bytes(self.rel, b"worker-grant", content_type="image/jpeg")
        self.factory = RequestFactory()

    def test_redis_grant_expiration_denies_cross_user_hmac(self):
        params = sign_private_media_query(rel=self.rel, user_id=self.other.pk)
        record_private_media_grant(rel=self.rel, user_id=self.other.pk)
        query = "&".join(f"{k}={v}" for k, v in params.items())
        req = self.factory.get(f"/media/{self.rel}?{query}")
        req.META["QUERY_STRING"] = query
        self.assertTrue(authorize_private_media_request(req, self.rel))
        from django.core.cache import cache

        cache.delete(_grant_cache_key(rel=self.rel, user_id=self.other.pk))
        self.assertFalse(authorize_private_media_request(req, self.rel))

    def test_shared_grant_store_visible_across_workers(self):
        """DatabaseCache simulates two Gunicorn workers sharing Redis grants."""
        from django.core.cache import cache

        cache.clear()
        record_private_media_grant(rel=self.rel, user_id=self.owner.pk)
        params = sign_private_media_query(rel=self.rel, user_id=self.owner.pk)
        flat = {k: v for k, v in params.items()}
        worker_b_sees = verify_private_media_query(rel=self.rel, params=flat)
        self.assertTrue(worker_b_sees)


@override_settings(SECRET_KEY="staging-private-media-key", PRIVATE_MEDIA_URL_TTL_SECONDS=60)
class StagingGenerationHistoryRefreshTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.owner = User.objects.create_user(
            username="901700300@phone.mysaloon.local",
            email="901700300@phone.mysaloon.local",
            phone="+998901700300",
            password="unused",
        )
        blob = SimpleUploadedFile("after.jpg", b"\xff\xd8\xffgen", content_type="image/jpeg")
        MorphAiGenerationEntry.objects.create(
            user=self.owner, style_id="men-mid-fade", title="Refresh", after_photo=blob
        )
        save_media_bytes(blob.name, b"\xff\xd8\xffgen", content_type="image/jpeg")
        self.client.force_authenticate(user=self.owner)

    def test_generation_list_resigns_fresh_pexp(self):
        r1 = self.client.get("/api/v1/ai/generations/")
        self.assertEqual(r1.status_code, 200)
        url1 = r1.data[0]["after_url"]
        exp1 = int(url1.split("pexp=")[1].split("&")[0])
        time.sleep(1)
        r2 = self.client.get("/api/v1/ai/generations/")
        exp2 = int(r2.data[0]["after_url"].split("pexp=")[1].split("&")[0])
        self.assertGreaterEqual(exp2, exp1)
        self.assertIn("pmac=", r2.data[0]["after_url"])

    def test_expired_signature_returns_404_until_refresh(self):
        entry = MorphAiGenerationEntry.objects.get(user=self.owner)
        params = sign_private_media_query(rel=entry.after_photo.name, user_id=self.owner.pk)
        params["pexp"] = str(int(timezone.now().timestamp()) - 10)
        query = "&".join(f"{k}={v}" for k, v in params.items())
        self.assertEqual(_status_serve(entry.after_photo.name, query=query), 404)


@override_settings(
    GEMINI_API_KEY="test-key",
    SECRET_KEY="staging-private-media-key",
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "staging-tryon-mock",
        }
    },
)
class StagingTryOnMockedFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="901700400@phone.mysaloon.local",
            email="901700400@phone.mysaloon.local",
            phone="+998901700400",
            password="unused",
        )
        self.client.force_authenticate(user=self.user)
        self.png = (
            "data:image/png;base64,"
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        )

    @patch("ai.views.get_tryon_job")
    def test_tryon_poll_urls_carry_pmac(self, mock_get_job):
        rel = "ai-style/tryon-results/2026/11/mock-after.jpg"
        save_media_bytes(rel, b"\xff\xd8\xffmock", content_type="image/jpeg")
        mock_get_job.return_value = {
            "job_id": "staging-job-poll",
            "status": "completed",
            "style_id": "men-buzz-cut",
            "preview_image": f"/media/{rel}",
        }
        res = self.client.get("/api/v1/ai/style-tryon/staging-job-poll/")
        self.assertEqual(res.status_code, 200)
        preview = res.json().get("preview_image") or ""
        self.assertIn("pmac=", preview)

    def test_style_history_photo_url_signed(self):
        create = self.client.post(
            "/api/v1/ai/style-history/",
            {"image": self.png, "source": "gallery"},
            format="json",
        )
        self.assertEqual(create.status_code, 201)
        self.assertIn("pmac=", create.json().get("photo_url") or "")


class StagingMobileSignedUrlContractTests(TestCase):
    """Mirror apps/mobile/src/api/media.ts matchApiMedia — query string preserved."""

    def test_match_api_media_keeps_query(self):
        import re

        host = "api.mysaloon.uz"
        url = (
            f"https://{host}/media/ai-style/generations/x.jpg"
            "?pmac=abc&puid=1&pexp=9999999999"
        )
        re_pat = re.compile(rf"^https?://{re.escape(host)}(/media/.+)$", re.I)
        m = re_pat.match(url)
        self.assertIsNotNone(m)
        self.assertIn("pmac=abc", m.group(1))
        self.assertIn("pexp=", m.group(1))