import json
from unittest.mock import patch

from django.conf import settings as django_settings
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.sms_otp import is_sms_provider_configured, otp_delivery_channel

_TEST_THROTTLE_RATES = {
    **django_settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
    "auth": "10000/minute",
    "phone_send": "10000/minute",
    "phone_send_per_number": "10000/minute",
    "phone_verify": "10000/minute",
    "phone_verify_per_number": "10000/minute",
    "phone_check": "10000/minute",
    "anon": "10000/minute",
    "user": "10000/minute",
}


@override_settings(
    SECURE_SSL_REDIRECT=False,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "telegram-otp-tests",
        }
    },
    REST_FRAMEWORK={
        **django_settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": _TEST_THROTTLE_RATES,
    },
)
class TelegramGatewayOtpTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    @patch.dict(
        "os.environ",
        {
            "AUTH_TELEGRAM_ENABLED": "true",
            "SMS_PROVIDER": "telegram",
            "TELEGRAM_GATEWAY_TOKEN": "test-token",
        },
        clear=False,
    )
    def test_send_code_uses_telegram_delivery(self):
        from accounts.otp_delivery import otp_delivery_channel as delivery_channel
        from accounts.auth_flags import auth_telegram_enabled

        self.assertTrue(auth_telegram_enabled())
        self.assertEqual(delivery_channel(), "telegram")

        def _urlopen(req, timeout=None):
            url = getattr(req, "full_url", None) or req.get_full_url()
            payload = {
                "ok": True,
                "result": {"request_id": "r1", "phone_number": "+998901990011"},
            }

            class _Resp:
                status = 200

                def read(self):
                    return json.dumps(payload).encode()

                def __enter__(self):
                    return self

                def __exit__(self, *args):
                    return False

            if "checkSendAbility" in url or "sendVerificationMessage" in url:
                return _Resp()
            raise AssertionError(url)

        with patch("urllib.request.urlopen", side_effect=_urlopen):
            res = self.client.post(
                "/api/v1/auth/phone/send-code/",
                {"phone": "901990011"},
                format="json",
            )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["delivery"], "telegram")
        self.assertNotIn("debug_code", body)
