"""OTP `debug_code` faqat bitta allowlist raqam uchun."""

from unittest.mock import patch

from django.conf import settings as django_settings
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.otp_exposure import (
    OTP_DEBUG_DISPLAY_E164,
    otp_debug_code_exposable_for_phone,
    phone_e164_for_otp_debug_compare,
)

_TEST_THROTTLE_RATES = {
    **django_settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
    "auth": "10000/minute",
    "anon": "10000/minute",
    "phone_send": "10000/minute",
    "phone_send_per_number": "10000/minute",
    "phone_verify": "10000/minute",
    "phone_verify_per_number": "10000/minute",
}


class OtpDebugExposureUnitTests(TestCase):
    def test_e164_normalization_before_allowlist_compare(self):
        self.assertEqual(phone_e164_for_otp_debug_compare("997042616"), OTP_DEBUG_DISPLAY_E164)
        self.assertEqual(
            phone_e164_for_otp_debug_compare("+998997042616"),
            OTP_DEBUG_DISPLAY_E164,
        )
        self.assertEqual(
            phone_e164_for_otp_debug_compare("998997042616"),
            OTP_DEBUG_DISPLAY_E164,
        )
        self.assertEqual(phone_e164_for_otp_debug_compare("901112233"), "+998901112233")

    @override_settings(DEBUG=True, OTP_EXPOSE_CODE=True)
    def test_allowlist_gate_in_development(self):
        self.assertTrue(otp_debug_code_exposable_for_phone("997042616"))
        self.assertFalse(otp_debug_code_exposable_for_phone("901112233"))

    @override_settings(DEBUG=False, OTP_EXPOSE_CODE=False, OTP_EXPOSE_ALLOWLIST_ONLY=False)
    def test_production_without_allowlist_flag_never_exposes(self):
        self.assertFalse(otp_debug_code_exposable_for_phone("997042616"))

    @override_settings(DEBUG=False, OTP_EXPOSE_ALLOWLIST_ONLY=True)
    def test_production_allowlist_only_for_test_phone(self):
        self.assertTrue(otp_debug_code_exposable_for_phone("997042616"))
        self.assertFalse(otp_debug_code_exposable_for_phone("901112233"))


@override_settings(
    DEBUG=True,
    OTP_EXPOSE_CODE=True,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "otp-debug-allowlist",
        }
    },
    REST_FRAMEWORK={
        **django_settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": _TEST_THROTTLE_RATES,
    },
)
class PhoneSendOtpDebugAllowlistTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        cache.clear()

    def tearDown(self):
        cache.clear()

    @patch("accounts.views_phone_auth.generate_otp_code", return_value="2468")
    def test_allowlisted_phone_gets_debug_code_in_development(self, _mock):
        res = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "997042616"},
            format="json",
        )
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(res.json().get("debug_code"), "2468")

    @patch("accounts.views_phone_auth.generate_otp_code", return_value="2468")
    def test_other_phone_never_gets_debug_code(self, _mock):
        res = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "901112233"},
            format="json",
        )
        self.assertEqual(res.status_code, 200, res.content)
        self.assertNotIn("debug_code", res.json())


@override_settings(
    DEBUG=False,
    OTP_EXPOSE_ALLOWLIST_ONLY=True,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "otp-debug-allowlist-prod",
        }
    },
    REST_FRAMEWORK={
        **django_settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": _TEST_THROTTLE_RATES,
    },
)
class PhoneSendOtpAllowlistOnlyProductionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        cache.clear()

    def tearDown(self):
        cache.clear()

    @patch("accounts.views_phone_auth.is_sms_provider_configured", return_value=False)
    @patch("accounts.views_phone_auth.generate_otp_code", return_value="1357")
    def test_allowlisted_phone_gets_debug_code_without_sms(self, _mock_code, _mock_sms):
        res = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "997042616"},
            format="json",
        )
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(res.json().get("debug_code"), "1357")

    @patch("accounts.views_phone_auth.is_sms_provider_configured", return_value=False)
    @patch("accounts.views_phone_auth.generate_otp_code", return_value="1357")
    def test_other_phone_503_without_sms(self, _mock_code, _mock_sms):
        res = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "901112233"},
            format="json",
        )
        self.assertEqual(res.status_code, 503, res.content)
        self.assertNotIn("debug_code", res.json())