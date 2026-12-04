from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from salons.models import Salon

User = get_user_model()


def _user_token(user) -> str:
    return str(RefreshToken.for_user(user).access_token)


@override_settings(
    GEMINI_API_KEY="test-key",
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "ai-tests",
        }
    },
)
class AiStyleAnalyzeTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="901111222@phone.mysaloon.local",
            email="901111222@phone.mysaloon.local",
            phone="+998901111222",
            password="unused",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {_user_token(self.user)}")
        self.tiny_png = (
            "data:image/png;base64,"
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        )

    @patch("ai.views.analyze_style_from_data_url")
    def test_style_analyze_returns_suggestions(self, mock_analyze):
        Salon.objects.create(
            name="Test Salon",
            latitude="41.2995",
            longitude="69.2401",
            is_published=True,
            subscription_status=Salon.SubscriptionStatus.ACTIVE,
        )
        mock_analyze.return_value = {
            "face_shape": "oval",
            "hair_type": "short",
            "summary_uz": "Oval yuzga qisqa kesim mos.",
            "detected_gender": "male",
            "gender_confidence": 0.92,
        }
        res = self.client.post(
            "/api/v1/ai/style-analyze/",
            {"image": self.tiny_png, "audience": "men"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["face_shape"], "oval")
        self.assertGreater(len(body["suggestions"]), 3)
        self.assertTrue(body["suggestions"][0]["id"].startswith("men-"))
        matches = [item["match"] for item in body["suggestions"]]
        self.assertEqual(matches, sorted(matches, reverse=True))
        self.assertIn("image_url", body["suggestions"][0])
        self.assertEqual(body["suggestions"][0]["salon_name"], "Test Salon")

    @patch("ai.views.analyze_style_from_data_url")
    def test_style_analyze_blocks_gender_mismatch(self, mock_analyze):
        mock_analyze.return_value = {
            "face_shape": "oval",
            "hair_type": "medium",
            "summary_uz": "Ayol yuzi.",
            "detected_gender": "female",
            "gender_confidence": 0.95,
        }
        res = self.client.post(
            "/api/v1/ai/style-analyze/",
            {"image": self.tiny_png, "audience": "men"},
            format="json",
        )
        self.assertEqual(res.status_code, 422)
        self.assertIn("Erkak", res.json()["detail"])

    def test_style_analyze_requires_auth(self):
        client = APIClient()
        res = client.post(
            "/api/v1/ai/style-analyze/",
            {"image": self.tiny_png, "audience": "men"},
            format="json",
        )
        self.assertIn(res.status_code, (401, 403))

    def test_style_analyze_requires_image(self):
        res = self.client.post("/api/v1/ai/style-analyze/", {"audience": "men"}, format="json")
        self.assertEqual(res.status_code, 400)

    @patch("ai.views.generate_tryon_preview")
    def test_style_tryon_returns_preview(self, mock_tryon):
        from decimal import Decimal
        from ai.services.runware_tryon import TryOnResult

        mock_tryon.return_value = TryOnResult(
            preview_image="data:image/png;base64,abc",
            prompt="test prompt",
            model="runware:400@2",
            provider="runware",
            prompt_tokens=100,
            candidates_tokens=1120,
            thoughts_tokens=0,
            total_tokens=1220,
            cost_usd=Decimal("0.033600"),
            tokens_estimated=False,
            latency_ms=1200,
        )
        with patch("ai.views.is_queue_enabled", return_value=False):
            res = self.client.post(
                "/api/v1/ai/style-tryon/",
                {"image": self.tiny_png, "style_id": "men-buzz-cut"},
                format="json",
            )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["style_id"], "men-buzz-cut")
        self.assertTrue(body["preview_image"].startswith("data:image/"))

    @patch("ai.views.enqueue_tryon_job", return_value="abc123job")
    def test_style_tryon_queues_with_redis(self, mock_enqueue):
        with patch("ai.views.is_queue_enabled", return_value=True):
            res = self.client.post(
                "/api/v1/ai/style-tryon/",
                {"image": self.tiny_png, "style_id": "men-buzz-cut"},
                format="json",
            )
        self.assertEqual(res.status_code, 202)
        body = res.json()
        self.assertEqual(body["job_id"], "abc123job")
        self.assertEqual(body["status"], "queued")
        mock_enqueue.assert_called_once()

    @patch("ai.views.get_tryon_job")
    def test_style_tryon_job_status(self, mock_get_job):
        mock_get_job.return_value = {
            "job_id": "abc123job",
            "status": "completed",
            "style_id": "men-buzz-cut",
            "style_title": "Buzz Cut",
            "preview_image": "data:image/png;base64,abc",
        }
        res = self.client.get("/api/v1/ai/style-tryon/abc123job/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "completed")

    def test_style_tryon_requires_style_id(self):
        res = self.client.post(
            "/api/v1/ai/style-tryon/",
            {"image": self.tiny_png},
            format="json",
        )
        self.assertEqual(res.status_code, 400)

    def test_style_tryon_requires_auth(self):
        client = APIClient()
        res = client.post(
            "/api/v1/ai/style-tryon/",
            {"image": self.tiny_png, "style_id": "men-buzz-cut"},
            format="json",
        )
        self.assertIn(res.status_code, (401, 403))

    @override_settings(GEMINI_API_KEY="", VERTEX_PROJECT_ID="", VERTEX_SERVICE_ACCOUNT_JSON="")
    def test_style_analyze_without_api_key(self):
        from ai.services.gemini_style import AiStyleError, analyze_style_from_data_url

        with self.assertRaises(AiStyleError) as ctx:
            analyze_style_from_data_url(self.tiny_png, "men")
        self.assertEqual(ctx.exception.status, 503)

    @patch("ai.views.check_face_in_data_url", return_value=(False, {}))
    def test_face_check_rejects_non_face(self, _mock_check):
        res = self.client.post(
            "/api/v1/ai/face-check/",
            {"image": self.tiny_png},
            format="json",
        )
        self.assertEqual(res.status_code, 400)
        self.assertFalse(res.json()["has_face"])
        self.assertIn("yuz", res.json()["detail"].lower())

    @patch("ai.views.check_face_in_data_url", return_value=(True, {}))
    def test_face_check_accepts_face(self, _mock_check):
        res = self.client.post(
            "/api/v1/ai/face-check/",
            {"image": self.tiny_png},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()["has_face"])


class HairstyleApiTests(TestCase):
    def test_hairstyles_list_returns_seed_catalog(self):
        res = self.client.get("/api/v1/hairstyles/")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(len(body), 62)
        self.assertEqual(body[0]["id"], "men-mid-fade")
        self.assertIn("image_url", body[0])

    def test_hairstyles_seo_scope_is_lightweight(self):
        res = self.client.get("/api/v1/hairstyles/", {"scope": "seo"})
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(len(body), 62)
        self.assertNotIn("image_url", body[0])
        self.assertIn("id", body[0])
        self.assertIn("slug", body[0])

    def test_hairstyles_list_filters_audience(self):
        res = self.client.get("/api/v1/hairstyles/", {"audience": "women"})
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(len(body), 12)

    def test_hairstyles_list_men_catalog(self):
        res = self.client.get("/api/v1/hairstyles/", {"audience": "men"})
        self.assertEqual(res.status_code, 200)
        slugs = {item["slug"] for item in res.json()}
        self.assertEqual(len(slugs), 50)
        self.assertIn("buzz-cut", slugs)
        self.assertIn("crew-cut", slugs)
        self.assertIn("wet-curl-taper", slugs)
        self.assertIn("curly-wolf-cut", slugs)

    def test_hairstyles_detail(self):
        res = self.client.get("/api/v1/hairstyles/men-buzz-cut/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["slug"], "buzz-cut")

    def test_hairstyles_detail_not_found(self):
        res = self.client.get("/api/v1/hairstyles/missing-style/")
        self.assertEqual(res.status_code, 404)

    def test_hairstyles_list_with_irland_persona(self):
        res = self.client.get(
            "/api/v1/hairstyles/",
            {"audience": "men", "persona": "irland"},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(len(body), 50)
        self.assertTrue(
            any("/media/hairstyles/men/personas/irland/" in (item.get("image_url") or "") for item in body)
            or any("/hairstyles/men/personas/irland/" in (item.get("image_url") or "") for item in body)
        )

    def test_hairstyles_detail_missing_persona_asset_returns_404(self):
        from unittest.mock import patch

        with patch("ai.views.has_persona_style_asset", return_value=False):
            res = self.client.get(
                "/api/v1/hairstyles/men-buzz-cut/",
                {"persona": "niki"},
            )
        self.assertEqual(res.status_code, 404)


@override_settings(
    GEMINI_API_KEY="test-key",
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "ai-history-tests",
        }
    },
)
class AiStyleHistoryTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user_a = User.objects.create_user(
            username="901222333@phone.mysaloon.local",
            email="901222333@phone.mysaloon.local",
            phone="+998901222333",
            password="unused",
        )
        self.user_b = User.objects.create_user(
            username="901333444@phone.mysaloon.local",
            email="901333444@phone.mysaloon.local",
            phone="+998901333444",
            password="unused",
        )
        self.tiny_png = (
            "data:image/png;base64,"
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        )

    def test_history_create_and_list_scoped_to_user(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {_user_token(self.user_a)}")
        create = self.client.post(
            "/api/v1/ai/style-history/",
            {"image": self.tiny_png, "source": "gallery"},
            format="json",
        )
        self.assertEqual(create.status_code, 201)
        self.assertTrue(create.json()["photo_url"])

        listed = self.client.get("/api/v1/ai/style-history/")
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(len(listed.json()), 1)
        self.assertEqual(listed.json()[0]["source"], "gallery")

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {_user_token(self.user_b)}")
        other = self.client.get("/api/v1/ai/style-history/")
        self.assertEqual(other.status_code, 200)
        self.assertEqual(other.json(), [])

    def test_history_replace_latest_updates_metadata(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {_user_token(self.user_a)}")
        self.client.post(
            "/api/v1/ai/style-history/",
            {"image": self.tiny_png, "source": "gallery"},
            format="json",
        )
        updated = self.client.post(
            "/api/v1/ai/style-history/",
            {
                "replace_latest": True,
                "source": "ai_analysis",
                "face_shape_key": "oval",
                "hair_type_key": "short",
            },
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        body = updated.json()
        self.assertEqual(body["source"], "ai_analysis")
        self.assertEqual(body["face_shape_key"], "oval")
        self.assertEqual(body["hair_type_key"], "short")

        listed = self.client.get("/api/v1/ai/style-history/")
        self.assertEqual(len(listed.json()), 1)

    def test_history_replace_latest_creates_when_empty(self):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {_user_token(self.user_a)}")
        created = self.client.post(
            "/api/v1/ai/style-history/",
            {
                "replace_latest": True,
                "image": self.tiny_png,
                "source": "camera_scan",
                "face_shape_key": "oval",
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json()["source"], "camera_scan")
        listed = self.client.get("/api/v1/ai/style-history/")
        self.assertEqual(len(listed.json()), 1)

    def test_history_requires_auth(self):
        res = APIClient().get("/api/v1/ai/style-history/")
        self.assertIn(res.status_code, (401, 403))
