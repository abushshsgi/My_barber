"""FINAL SECURITY GATE — adversarial regressions for Auth cb312b6f hardenings."""

from __future__ import annotations

import json
from unittest.mock import MagicMock, patch

from django.conf import settings as django_settings
from django.core import mail
from django.test import TestCase, override_settings

from accounts.otp_delivery import send_phone_login_otp, verify_phone_otp
from accounts.phone_auth import (
    TG_STATUS_PENDING,
    TG_STATUS_SENT,
    acquire_telegram_send_lock,
    claim_telegram_verification_once,
    get_pending_telegram_request_id,
    phone_owns_telegram_request,
    release_telegram_send_lock,
    store_telegram_gateway_session,
)
from accounts.providers.email_login_otp import EmailLoginOtpError, issue_email_login_otp
from accounts.providers.telegram_gateway import TelegramGatewayError

_TEST_THROTTLE_RATES = {
    **django_settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
    "auth": "10000/minute",
    "phone_send": "10000/minute",
    "phone_send_per_number": "10000/minute",
    "phone_verify": "10000/minute",
    "phone_verify_per_number": "10000/minute",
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
            "LOCATION": "auth-security-gate",
        }
    },
    REST_FRAMEWORK={
        **django_settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": _TEST_THROTTLE_RATES,
    },
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="noreply@mysaloon.uz",
)
class AuthSecurityGateTests(TestCase):
    @patch.dict(
        "os.environ",
        {
            "AUTH_TELEGRAM_ENABLED": "true",
            "TELEGRAM_GATEWAY_TOKEN": "tok",
            "AUTH_SMS_ENABLED": "false",
        },
        clear=False,
    )
    def test_concurrent_send_lock_blocks_second_inflight(self):
        phone = "+998901234567"
        owner = acquire_telegram_send_lock(phone)
        self.assertIsInstance(owner, str)
        self.assertIsNone(acquire_telegram_send_lock(phone))
        release_telegram_send_lock(phone, owner)
        self.assertIsInstance(acquire_telegram_send_lock(phone), str)

    @patch.dict(
        "os.environ",
        {
            "AUTH_TELEGRAM_ENABLED": "true",
            "TELEGRAM_GATEWAY_TOKEN": "tok",
            "AUTH_SMS_ENABLED": "false",
        },
        clear=False,
    )
    def test_resume_pending_skips_second_ability_check(self):
        phone = "+998909990001"
        store_telegram_gateway_session(phone, "pending-rid", status=TG_STATUS_PENDING)
        self.assertEqual(get_pending_telegram_request_id(phone), "pending-rid")

        calls = []

        def _urlopen(req, timeout=None):
            url = getattr(req, "full_url", None) or req.get_full_url()
            calls.append(url)
            if "checkSendAbility" in url:
                raise AssertionError("must not call checkSendAbility when pending exists")
            if "sendVerificationMessage" in url:
                body = json.loads(req.data.decode())
                self.assertEqual(body.get("request_id"), "pending-rid")
                return _JsonResp(
                    {
                        "ok": True,
                        "result": {"request_id": "pending-rid", "phone_number": phone},
                    }
                )
            raise AssertionError(url)

        with patch("urllib.request.urlopen", side_effect=_urlopen):
            send_phone_login_otp(phone)
        self.assertEqual(len(calls), 1)
        self.assertIn("sendVerificationMessage", calls[0])

    @patch.dict(
        "os.environ",
        {
            "AUTH_TELEGRAM_ENABLED": "true",
            "TELEGRAM_GATEWAY_TOKEN": "tok",
        },
        clear=False,
    )
    def test_verify_rejected_while_pending(self):
        phone = "+998909990002"
        store_telegram_gateway_session(phone, "rid-pending", status=TG_STATUS_PENDING)
        ok, detail = verify_phone_otp(phone, "123456")
        self.assertFalse(ok)
        self.assertIn("yuborilmoqda", detail.lower())

    @patch.dict(
        "os.environ",
        {
            "AUTH_TELEGRAM_ENABLED": "true",
            "TELEGRAM_GATEWAY_TOKEN": "tok",
        },
        clear=False,
    )
    def test_cross_phone_request_id_rejected(self):
        store_telegram_gateway_session("+998901111111", "shared-rid", status=TG_STATUS_SENT)
        with self.assertRaises(Exception):
            store_telegram_gateway_session("+998902222222", "shared-rid", status=TG_STATUS_SENT)
        self.assertTrue(phone_owns_telegram_request("+998901111111", "shared-rid"))
        self.assertFalse(phone_owns_telegram_request("+998902222222", "shared-rid"))

    @patch.dict(
        "os.environ",
        {
            "AUTH_TELEGRAM_ENABLED": "true",
            "TELEGRAM_GATEWAY_TOKEN": "tok",
        },
        clear=False,
    )
    def test_verification_claim_once_blocks_replay(self):
        self.assertTrue(claim_telegram_verification_once("rid-once"))
        self.assertFalse(claim_telegram_verification_once("rid-once"))

    @patch.dict(
        "os.environ",
        {
            "AUTH_TELEGRAM_ENABLED": "true",
            "TELEGRAM_GATEWAY_TOKEN": "tok",
        },
        clear=False,
    )
    def test_successful_verify_claims_and_blocks_second(self):
        phone = "+998909990003"
        store_telegram_gateway_session(phone, "rid-ok", status=TG_STATUS_SENT)

        def _urlopen(req, timeout=None):
            return _JsonResp(
                {
                    "ok": True,
                    "result": {
                        "request_id": "rid-ok",
                        "phone_number": phone,
                        "verification_status": {"status": "code_valid"},
                    },
                }
            )

        with patch("urllib.request.urlopen", side_effect=_urlopen):
            ok1, _ = verify_phone_otp(phone, "654321")
            ok2, detail2 = verify_phone_otp(phone, "654321")
        self.assertTrue(ok1)
        self.assertFalse(ok2)

    @patch.dict("os.environ", {"AUTH_EMAIL_OTP_ENABLED": "true"}, clear=False)
    def test_email_html_failure_does_not_fallback_double_send(self):
        with patch(
            "accounts.providers.email_login_otp.render_to_string",
            return_value="<html>code</html>",
        ):
            with patch(
                "django.core.mail.EmailMultiAlternatives.send",
                side_effect=RuntimeError("smtp down"),
            ):
                with self.assertRaises(EmailLoginOtpError):
                    issue_email_login_otp("dup@example.com")
        self.assertEqual(len(mail.outbox), 0)

    def test_auth_methods_sms_false_when_sms_disabled(self):
        from rest_framework.test import APIClient

        client = APIClient()
        with patch.dict(
            "os.environ",
            {
                "AUTH_SMS_ENABLED": "false",
                "AUTH_TELEGRAM_ENABLED": "false",
                "AUTH_EMAIL_OTP_ENABLED": "false",
                "AUTH_GOOGLE_ENABLED": "false",
                "SMS_PROVIDER": "eskiz",
                "ESKIZ_EMAIL": "a@b.c",
                "ESKIZ_PASSWORD": "x",
            },
            clear=False,
        ):
            res = client.get("/api/v1/auth/methods/")
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.json()["methods"]["sms"])
        self.assertTrue(res.json()["sms_disabled"])

    @patch.dict(
        "os.environ",
        {
            "AUTH_TELEGRAM_ENABLED": "true",
            "TELEGRAM_GATEWAY_TOKEN": "tok",
        },
        clear=False,
    )
    def test_send_timeout_keeps_pending_for_resume(self):
        phone = "+998909990004"
        ability_calls = {"n": 0}

        def _urlopen(req, timeout=None):
            url = getattr(req, "full_url", None) or req.get_full_url()
            if "checkSendAbility" in url:
                ability_calls["n"] += 1
                return _JsonResp(
                    {"ok": True, "result": {"request_id": "rid-to", "phone_number": phone}}
                )
            if "sendVerificationMessage" in url:
                raise TelegramGatewayError("TELEGRAM_NOT_AVAILABLE", "timeout", http_status=503)
            raise AssertionError(url)

        with patch("urllib.request.urlopen", side_effect=_urlopen):
            with self.assertRaises(TelegramGatewayError):
                send_phone_login_otp(phone)
        self.assertEqual(get_pending_telegram_request_id(phone), "rid-to")
        self.assertEqual(ability_calls["n"], 1)

        # Second attempt resumes — no second ability charge
        def _urlopen2(req, timeout=None):
            url = getattr(req, "full_url", None) or req.get_full_url()
            if "checkSendAbility" in url:
                ability_calls["n"] += 1
                raise AssertionError("second ability check")
            if "sendVerificationMessage" in url:
                return _JsonResp(
                    {"ok": True, "result": {"request_id": "rid-to", "phone_number": phone}}
                )
            raise AssertionError(url)

        with patch("urllib.request.urlopen", side_effect=_urlopen2):
            send_phone_login_otp(phone)
        self.assertEqual(ability_calls["n"], 1)
        self.assertIsNone(get_pending_telegram_request_id(phone))
