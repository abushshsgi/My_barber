from rest_framework.test import APIClient

from accounts.models import User
from ai.models import HairCareProfile
from django.test import TestCase

from hair_advisor.tests.support import grant_morph_care_entitlement


class HairScanApiTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="hairscanapi",
            email="hair-advisor-test@example.com",
            phone="+998901234567",
            password="test-pass-123!",
            role=User.Role.USER,
        )
        HairCareProfile.objects.create(
            user=self.user,
            condition="normal",
            texture="straight",
            color_status="natural",
        )
        grant_morph_care_entitlement(self.user)
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_invalid_barcode_rejected(self):
        res = self.client.post(
            "/api/v1/hair-advisor/scans/",
            {"input_method": "barcode", "barcode": "123"},
            format="json",
        )
        self.assertIn(res.status_code, (400, 403))

    def test_history_empty(self):
        res = self.client.get("/api/v1/hair-advisor/history/")
        self.assertEqual(res.status_code, 200)
        self.assertIsInstance(res.json(), list)

    def test_history_matches_scans_list_subscription_gate(self):
        from unittest.mock import patch

        with patch("hair_advisor.views.morph_care_block", return_value={"detail": "blocked", "code": "no_care"}):
            hist = self.client.get("/api/v1/hair-advisor/history/")
            scans = self.client.get("/api/v1/hair-advisor/scans/")
        self.assertEqual(hist.status_code, 403)
        self.assertEqual(scans.status_code, 403)