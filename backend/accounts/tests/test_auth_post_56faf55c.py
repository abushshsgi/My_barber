"""POST 56faf55c residual-risk regressions — Google replay, locks, Redis fail-closed."""

from __future__ import annotations

import time
from unittest.mock import patch

from django.conf import settings as django_settings
from django.core.cache import cache
from django.test import SimpleTestCase, TestCase, override_settings

from accounts.google_auth import (
    GoogleAuthError,
    GoogleProfile,
    _consume_once,
    consume_google_presentation,
    verify_google_id_token,
)
from accounts.phone_auth import (
    acquire_telegram_send_lock,
    release_telegram_send_lock,
)
from accounts.providers.email_login_otp import (
    EmailLoginOtpError,
    issue_email_login_otp,
    reserve_email_resend,
    verify_email_login_otp,
)


@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "auth-post-56faf55c",
        }
    },
)
class GoogleReplayTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def test_presentation_consumed_once(self):
        token = "header.payload.sig-unique-1"
        consume_google_presentation(token, int(time.time()) + 600)
        with self.assertRaises(GoogleAuthError) as ctx:
            consume_google_presentation(token, int(time.time()) + 600)
        self.assertEqual(ctx.exception.code, "GOOGLE_TOKEN_REPLAY")

    def test_nonce_consume_once(self):
        _consume_once("google_nonce:used:abc", 300)
        with self.assertRaises(GoogleAuthError) as ctx:
            _consume_once("google_nonce:used:abc", 300)
        self.assertEqual(ctx.exception.code, "GOOGLE_TOKEN_REPLAY")

    def test_replay_store_unavailable_fail_closed(self):
        with patch("accounts.google_auth.cache.add", side_effect=RuntimeError("redis down")):
            with self.assertRaises(GoogleAuthError) as ctx:
                consume_google_presentation("t.jwt", int(time.time()) + 120)
        self.assertEqual(ctx.exception.code, "GOOGLE_REPLAY_STORE_UNAVAILABLE")
        self.assertEqual(ctx.exception.status, 503)

    @patch.dict("os.environ", {"GOOGLE_OAUTH_CLIENT_ID": "client.apps.googleusercontent.com"}, clear=False)
    def test_verify_rejects_nonce_mismatch(self):
        payload = {
            "iss": "https://accounts.google.com",
            "sub": "sub-1",
            "email": "a@example.com",
            "email_verified": True,
            "nonce": "expected-nonce",
            "exp": int(time.time()) + 600,
            "name": "A",
        }

        with patch("google.oauth2.id_token.verify_oauth2_token", return_value=payload):
            with self.assertRaises(GoogleAuthError) as ctx:
                verify_google_id_token("jwt.token", client_nonce="wrong")
        self.assertEqual(ctx.exception.code, "GOOGLE_NONCE_MISMATCH")

    @patch.dict("os.environ", {"GOOGLE_OAUTH_CLIENT_ID": "client.apps.googleusercontent.com"}, clear=False)
    def test_verify_accepts_sha256_client_nonce_and_blocks_replay(self):
        import hashlib

        raw = "raw-client-nonce-value"
        digest = hashlib.sha256(raw.encode()).hexdigest()
        payload = {
            "iss": "https://accounts.google.com",
            "sub": "sub-2",
            "email": "b@example.com",
            "email_verified": True,
            "nonce": digest,
            "exp": int(time.time()) + 600,
            "name": "B",
        }
        jwt = "jwt.token.replay"

        with patch("google.oauth2.id_token.verify_oauth2_token", return_value=payload):
            profile = verify_google_id_token(jwt, client_nonce=raw)
            self.assertIsInstance(profile, GoogleProfile)
            self.assertEqual(profile.sub, "sub-2")
            with self.assertRaises(GoogleAuthError) as ctx:
                verify_google_id_token(jwt, client_nonce=raw)
        self.assertEqual(ctx.exception.code, "GOOGLE_TOKEN_REPLAY")

    @patch.dict("os.environ", {"GOOGLE_OAUTH_CLIENT_ID": "client.apps.googleusercontent.com"}, clear=False)
    def test_issuer_must_be_google(self):
        payload = {
            "iss": "https://evil.example",
            "sub": "sub-3",
            "email": "c@example.com",
            "email_verified": True,
            "exp": int(time.time()) + 600,
        }
        with patch("google.oauth2.id_token.verify_oauth2_token", return_value=payload):
            with self.assertRaises(GoogleAuthError) as ctx:
                verify_google_id_token("jwt.badiss")
        self.assertEqual(ctx.exception.code, "GOOGLE_TOKEN_INVALID")


@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "auth-post-56faf55c-tg",
        }
    },
)
class TelegramLockOwnershipTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def test_lock_owner_token_and_foreign_release_ignored(self):
        phone = "+998901230001"
        owner = acquire_telegram_send_lock(phone)
        self.assertIsInstance(owner, str)
        self.assertIsNotNone(owner)
        self.assertIsNone(acquire_telegram_send_lock(phone))

        release_telegram_send_lock(phone, "not-the-owner")
        self.assertIsNone(acquire_telegram_send_lock(phone))

        release_telegram_send_lock(phone, owner)
        again = acquire_telegram_send_lock(phone)
        self.assertIsInstance(again, str)

    def test_lock_fail_closed_when_redis_down(self):
        with patch("accounts.phone_auth.cache.add", side_effect=RuntimeError("down")):
            self.assertIsNone(acquire_telegram_send_lock("+998901230002"))


@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "auth-post-56faf55c-email",
        }
    },
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="noreply@mysaloon.uz",
)
class EmailRedisFailClosedTests(TestCase):
    def setUp(self):
        cache.clear()

    def test_reserve_fail_closed(self):
        with patch(
            "accounts.providers.email_login_otp.cache.add",
            side_effect=RuntimeError("redis"),
        ):
            ok, retry = reserve_email_resend("x@example.com")
        self.assertFalse(ok)
        self.assertGreater(retry, 0)

    def test_verify_fail_closed(self):
        with patch(
            "accounts.providers.email_login_otp.cache.get",
            side_effect=RuntimeError("redis"),
        ):
            ok, detail = verify_email_login_otp("x@example.com", "123456")
        self.assertFalse(ok)
        self.assertIn("vaqtincha", detail.lower())

    @patch.dict("os.environ", {"AUTH_EMAIL_OTP_ENABLED": "true"}, clear=False)
    def test_concurrent_resend_second_blocked(self):
        with patch(
            "accounts.providers.email_login_otp.send_email_login_otp_message",
            return_value=None,
        ):
            issue_email_login_otp("once@example.com")
            with self.assertRaises(EmailLoginOtpError) as ctx:
                issue_email_login_otp("once@example.com")
        self.assertEqual(ctx.exception.code, "EMAIL_RATE_LIMITED")

    @patch.dict("os.environ", {"AUTH_EMAIL_OTP_ENABLED": "true"}, clear=False)
    def test_send_failure_releases_resend_slot(self):
        with patch(
            "accounts.providers.email_login_otp.send_email_login_otp_message",
            side_effect=EmailLoginOtpError("EMAIL_DELIVERY_FAILED", "fail"),
        ):
            with self.assertRaises(EmailLoginOtpError):
                issue_email_login_otp("fail@example.com")
        ok, _ = reserve_email_resend("fail@example.com")
        self.assertTrue(ok)


@override_settings(
    SECURE_SSL_REDIRECT=False,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "auth-post-56faf55c-methods",
        }
    },
    REST_FRAMEWORK={
        **django_settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": {
            **django_settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
            "auth": "10000/minute",
            "anon": "10000/minute",
            "user": "10000/minute",
        },
    },
)
class AuthMethodsAuthorityTests(TestCase):
    def test_methods_endpoint_is_backend_authority(self):
        from rest_framework.test import APIClient

        client = APIClient()
        with patch.dict(
            "os.environ",
            {
                "AUTH_SMS_ENABLED": "false",
                "AUTH_TELEGRAM_ENABLED": "true",
                "TELEGRAM_GATEWAY_TOKEN": "tok",
                "AUTH_EMAIL_OTP_ENABLED": "false",
                "AUTH_GOOGLE_ENABLED": "false",
            },
            clear=False,
        ):
            res = client.get("/api/v1/auth/methods/")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["methods"]["telegram"])
        self.assertFalse(body["methods"]["email_otp"])
        self.assertFalse(body["methods"]["google"])
        self.assertFalse(body["methods"]["sms"])
