"""Telegram Gateway + Email OTP + SMS disable — unified auth tests."""

from __future__ import annotations

import json
from unittest.mock import patch

from django.conf import settings as django_settings
from django.core import mail
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.auth_flags import auth_sms_enabled, auth_telegram_enabled
from accounts.otp_delivery import uses_otp_dev, uses_telegram_gateway
from accounts.providers.telegram_gateway import TelegramGatewayError, send_verification_message
from accounts.sms_otp import send_login_otp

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


class _JsonResp:
    def __init__(self, payload: dict, status: int = 200):
        self.status = status
        self._payload = payload

    def read(self):
        return json.dumps(self._payload).encode()

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


@override_settings(
    SECURE_SSL_REDIRECT=False,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "auth-providers-overhaul",
        }
    },
    REST_FRAMEWORK={
        **django_settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": _TEST_THROTTLE_RATES,
    },
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="noreply@mysaloon.uz",
)
class AuthProvidersOverhaulTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    @patch.dict(
        "os.environ",
        {
            "AUTH_SMS_ENABLED": "false",
            "OTP_PROVIDER": "otp_dev",
            "OTP_DEV_ENABLED": "true",
            "OTP_DEV_API_KEY": "k",
            "OTP_DEV_SENDER": "s",
            "OTP_DEV_TEMPLATE_ID": "t",
            "SMS_PROVIDER": "",
            "TELEGRAM_GATEWAY_TOKEN": "",
        },
        clear=False,
    )
    def test_sms_and_otp_dev_disabled_by_default_flag(self):
        self.assertFalse(auth_sms_enabled())
        self.assertFalse(uses_otp_dev())

    @patch.dict(
        "os.environ",
        {
            "AUTH_SMS_ENABLED": "false",
            "SMS_PROVIDER": "eskiz",
            "ESKIZ_EMAIL": "a@b.c",
            "ESKIZ_PASSWORD": "x",
        },
        clear=False,
    )
    def test_eskiz_send_blocked_when_sms_disabled(self):
        with self.assertRaises(RuntimeError):
            send_login_otp("+998901112233", "1234")

    @patch.dict(
        "os.environ",
        {
            "AUTH_TELEGRAM_ENABLED": "true",
            "TELEGRAM_GATEWAY_TOKEN": "test-token",
            "SMS_PROVIDER": "telegram",
            "AUTH_SMS_ENABLED": "false",
        },
        clear=False,
    )
    def test_telegram_send_and_verify_success(self):
        self.assertTrue(auth_telegram_enabled())
        self.assertTrue(uses_telegram_gateway())

        send_payload = {
            "ok": True,
            "result": {
                "request_id": "req-1",
                "phone_number": "+998901990011",
            },
        }
        verify_payload = {
            "ok": True,
            "result": {
                "request_id": "req-1",
                "verification_status": {"status": "code_valid"},
            },
        }
        calls = {"n": 0}

        def _urlopen(req, timeout=None):
            calls["n"] += 1
            url = getattr(req, "full_url", None) or req.get_full_url()
            if "checkSendAbility" in url:
                return _JsonResp(
                    {"ok": True, "result": {"request_id": "req-1", "phone_number": "+998901990011"}}
                )
            if "sendVerificationMessage" in url:
                body = json.loads(req.data.decode())
                self.assertNotIn("code", body)
                self.assertEqual(body.get("code_length"), 6)
                self.assertEqual(body.get("request_id"), "req-1")
                return _JsonResp(send_payload)
            if "checkVerificationStatus" in url:
                body = json.loads(req.data.decode())
                self.assertEqual(body.get("request_id"), "req-1")
                self.assertEqual(body.get("code"), "654321")
                return _JsonResp(verify_payload)
            raise AssertionError(url)

        with patch("urllib.request.urlopen", side_effect=_urlopen):
            send_res = self.client.post(
                "/api/v1/auth/phone/send-code/",
                {"phone": "901990011"},
                format="json",
            )
            self.assertEqual(send_res.status_code, 200, send_res.content)
            self.assertEqual(send_res.json()["delivery"], "telegram")
            self.assertEqual(send_res.json()["code_length"], 6)
            self.assertNotIn("debug_code", send_res.json())

            verify_res = self.client.post(
                "/api/v1/auth/phone/verify/",
                {"phone": "901990011", "code": "654321"},
                format="json",
            )
        self.assertEqual(verify_res.status_code, 200, verify_res.content)
        self.assertIn("access", verify_res.json())
        self.assertEqual(calls["n"], 3)

    @patch.dict(
        "os.environ",
        {
            "AUTH_TELEGRAM_ENABLED": "true",
            "TELEGRAM_GATEWAY_TOKEN": "test-token",
            "SMS_PROVIDER": "telegram",
        },
        clear=False,
    )
    def test_telegram_invalid_code(self):
        send_payload = {
            "ok": True,
            "result": {"request_id": "req-2", "phone_number": "+998901990022"},
        }
        verify_payload = {
            "ok": True,
            "result": {
                "request_id": "req-2",
                "verification_status": {"status": "code_invalid"},
            },
        }

        def _urlopen(req, timeout=None):
            url = getattr(req, "full_url", None) or req.get_full_url()
            if "checkSendAbility" in url:
                return _JsonResp(send_payload)
            if "sendVerificationMessage" in url:
                return _JsonResp(send_payload)
            return _JsonResp(verify_payload)

        with patch("urllib.request.urlopen", side_effect=_urlopen):
            self.client.post(
                "/api/v1/auth/telegram/send/",
                {"phone": "901990022"},
                format="json",
            )
            bad = self.client.post(
                "/api/v1/auth/telegram/verify/",
                {"phone": "901990022", "code": "000000"},
                format="json",
            )
        self.assertEqual(bad.status_code, 400)

    @patch.dict(
        "os.environ",
        {
            "AUTH_TELEGRAM_ENABLED": "true",
            "TELEGRAM_GATEWAY_TOKEN": "test-token",
        },
        clear=False,
    )
    def test_telegram_provider_maps_balance_error(self):
        class _Err(Exception):
            pass

        import urllib.error

        def _urlopen(req, timeout=None):
            raise urllib.error.HTTPError(
                url="https://gatewayapi.telegram.org/sendVerificationMessage",
                code=400,
                msg="bad",
                hdrs=None,
                fp=__import__("io").BytesIO(
                    json.dumps({"ok": False, "error": "BALANCE_TOO_LOW"}).encode()
                ),
            )

        with patch("urllib.request.urlopen", side_effect=_urlopen):
            with self.assertRaises(TelegramGatewayError) as ctx:
                send_verification_message("+998901990033")
        self.assertEqual(ctx.exception.code, "TELEGRAM_BALANCE")

    @patch.dict(
        "os.environ",
        {"AUTH_EMAIL_OTP_ENABLED": "true"},
        clear=False,
    )
    def test_email_otp_send_and_verify(self):
        send = self.client.post(
            "/api/v1/auth/email/otp/send/",
            {"email": "user@example.com"},
            format="json",
        )
        self.assertEqual(send.status_code, 200, send.content)
        self.assertEqual(send.json()["delivery"], "email")
        self.assertEqual(send.json()["code_length"], 6)
        self.assertNotIn("code", send.json())
        self.assertEqual(len(mail.outbox), 1)
        body = mail.outbox[0].body
        # Extract 6-digit code from text body
        import re

        match = re.search(r"\b(\d{6})\b", body)
        self.assertIsNotNone(match)
        code = match.group(1)

        verify = self.client.post(
            "/api/v1/auth/email/otp/verify/",
            {"email": "user@example.com", "code": code},
            format="json",
        )
        self.assertEqual(verify.status_code, 200, verify.content)
        self.assertIn("access", verify.json())
        self.assertTrue(verify.json()["is_new_user"])

    @patch.dict(
        "os.environ",
        {"AUTH_EMAIL_OTP_ENABLED": "false"},
        clear=False,
    )
    def test_email_otp_disabled(self):
        res = self.client.post(
            "/api/v1/auth/email/otp/send/",
            {"email": "user@example.com"},
            format="json",
        )
        self.assertEqual(res.status_code, 503)
        self.assertEqual(res.json()["error_code"], "AUTH_METHOD_DISABLED")

    @patch.dict(
        "os.environ",
        {"AUTH_EMAIL_OTP_ENABLED": "true"},
        clear=False,
    )
    def test_email_otp_wrong_code(self):
        self.client.post(
            "/api/v1/auth/email/otp/send/",
            {"email": "wrong@example.com"},
            format="json",
        )
        bad = self.client.post(
            "/api/v1/auth/email/otp/verify/",
            {"email": "wrong@example.com", "code": "000000"},
            format="json",
        )
        self.assertEqual(bad.status_code, 400)
