from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken
from ai.generation_lifecycle import delete_generation_for_user
from ai.models import MorphAiGenerationEntry

User = get_user_model()

class GenerationLifecycleTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="g1@t.local", email="g1@t.local", phone="+998901111001", password="x")
        self.client = APIClient()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {RefreshToken.for_user(self.user).access_token}")

    def test_favorite_and_delete(self):
        blob = SimpleUploadedFile("after.jpg", b"x", content_type="image/jpeg")
        entry = MorphAiGenerationEntry.objects.create(user=self.user, style_id="men-mid-fade", title="T", after_photo=blob)
        res = self.client.patch(f"/api/v1/ai/generations/{entry.pk}/", {"is_favorite": True}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()["is_favorite"])
        self.assertEqual(self.client.delete(f"/api/v1/ai/generations/{entry.pk}/").status_code, 204)
