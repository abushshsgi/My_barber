from rest_framework.test import APITestCase

from accounts.models import User
from product_guides.models import Guide
from product_guides.management.commands.seed_product_guides import Command as SeedCommand


class ProductGuidesApiTests(APITestCase):
    def setUp(self):
        SeedCommand().handle()
        self.user = User.objects.create_user(
            username="guideuser",
            email="guide@test.uz",
            phone="+998901112233",
            password="secret",
            role=User.Role.USER,
        )

    def test_list_published_guides_for_route(self):
        res = self.client.get("/api/v1/product-guides/", {"audience": "user", "locale": "uz", "route": "/morf-ai/try-on"})
        self.assertEqual(res.status_code, 200)
        ids = {row["stable_id"] for row in res.data["guides"]}
        self.assertIn("user.morf.try-on", ids)

    def test_detail_steps(self):
        res = self.client.get("/api/v1/product-guides/user.morf.try-on/", {"locale": "en"})
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(len(res.data["steps"]), 1)

    def test_progress_requires_auth(self):
        guide = Guide.objects.get(stable_id="user.morf.try-on")
        self.assertIsNotNone(guide.published_version)
        res = self.client.post(
            f"/api/v1/product-guides/{guide.stable_id}/progress/",
            {"current_step_index": 1, "status": "in_progress"},
            format="json",
        )
        self.assertEqual(res.status_code, 401)

    def test_progress_persists(self):
        self.client.force_authenticate(user=self.user)
        res = self.client.post(
            "/api/v1/product-guides/user.morf.try-on/progress/",
            {"current_step_index": 2, "status": "completed"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        mine = self.client.get("/api/v1/product-guides/me/progress/")
        self.assertEqual(mine.status_code, 200)
        self.assertEqual(len(mine.data["progress"]), 1)