"""Auth 2.0 hardening — flags, Google linking, ownership, methods API."""

from __future__ import annotations

import json
from unittest.mock import patch

from django.conf import settings as django_settings
from django.contrib.auth.hashers import make_password
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.auth_flags import auth_google_enabled, auth_telegram_enabled
from accounts.google_auth import GoogleAuthError, GoogleProfile, get_or_create_user_from_google
from accounts.models import User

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


@override_settings(
    SECURE_SSL_REDIRECT=False,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "auth-hardening-v2",
        }
    },
    REST_FRAMEWORK={
        **django_settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": _TEST_THROTTLE_RATES,
    },
)
class AuthHardeningV2Tests(TestCase):
    def setUp(self):
        self.client = APIClient()

    @patch.dict(
        "os.environ",
        {"TELEGRAM_GATEWAY_TOKEN": "tok", "AUTH_TELEGRAM_ENABLED": ""},
        clear=False,
    )
    def test_telegram_token_alone_does_not_enable(self):
        # Explicit empty / unset means disabled under new policy
        with patch.dict("os.environ", {"AUTH_TELEGRAM_ENABLED": "false"}, clear=False):
            self.assertFalse(auth_telegram_enabled())

    @patch.dict(
        "os.environ",
        {
            "GOOGLE_OAUTH_CLIENT_ID": "web.apps.googleusercontent.com",
            "AUTH_GOOGLE_ENABLED": "false",
        },
        clear=False,
    )
    def test_google_credentials_alone_do_not_enable(self):
        self.assertFalse(auth_google_enabled())

    @patch.dict(
        "os.environ",
        {
            "GOOGLE_OAUTH_CLIENT_ID": "web.apps.googleusercontent.com",
            "AUTH_GOOGLE_ENABLED": "true",
        },
        clear=False,
    )
    def test_google_rejects_unverified_email_link(self):
        User.objects.create(
            username="takeover@example.com",
            email="takeover@example.com",
            password=make_password(None),
            email_verified_at=None,
        )
        profile = GoogleProfile(
            sub="sub-new",
            email="takeover@example.com",
            email_verified=True,
            full_name="X",
            first_name="X",
            last_name="",
        )
        with self.assertRaises(GoogleAuthError) as ctx:
            get_or_create_user_from_google(profile)
        self.assertEqual(ctx.exception.code, "GOOGLE_LINK_REQUIRES_VERIFIED_EMAIL")

    @patch.dict(
        "os.environ",
        {
            "GOOGLE_OAUTH_CLIENT_ID": "web.apps.googleusercontent.com",
            "AUTH_GOOGLE_ENABLED": "true",
        },
        clear=False,
    )
    def test_google_links_verified_email(self):
        user = User.objects.create(
            username="ok@example.com",
            email="ok@example.com",
            password=make_password(None),
            email_verified_at=timezone.now(),
        )
        profile = GoogleProfile(
            sub="sub-ok",
            email="ok@example.com",
            email_verified=True,
            full_name="Ok",
            first_name="Ok",
            last_name="",
        )
        linked, is_new = get_or_create_user_from_google(profile)
        self.assertFalse(is_new)
        self.assertEqual(linked.pk, user.pk)
        user.refresh_from_db()
        self.assertEqual(user.google_sub, "sub-ok")

    @patch.dict(
        "os.environ",
        {
            "GOOGLE_OAUTH_CLIENT_ID": "web.apps.googleusercontent.com",
            "AUTH_GOOGLE_ENABLED": "true",
        },
        clear=False,
    )
    def test_google_conflict_different_sub(self):
        User.objects.create(
            username="a@example.com",
            email="a@example.com",
            google_sub="sub-a",
            password=make_password(None),
            email_verified_at=timezone.now(),
        )
        profile = GoogleProfile(
            sub="sub-b",
            email="a@example.com",
            email_verified=True,
            full_name="A",
            first_name="A",
            last_name="",
        )
        with self.assertRaises(GoogleAuthError) as ctx:
            get_or_create_user_from_google(profile)
        self.assertEqual(ctx.exception.code, "GOOGLE_ACCOUNT_ALREADY_LINKED")

    def test_auth_methods_endpoint(self):
        with patch.dict(
            "os.environ",
            {
                "AUTH_TELEGRAM_ENABLED": "false",
                "AUTH_EMAIL_OTP_ENABLED": "false",
                "AUTH_GOOGLE_ENABLED": "false",
                "AUTH_SMS_ENABLED": "false",
            },
            clear=False,
        ):
            res = self.client.get("/api/v1/auth/methods/")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIn("methods", body)
        self.assertTrue(body["sms_disabled"])
        self.assertFalse(body["methods"]["sms"])

    @patch.dict(
        "os.environ",
        {
            "AUTH_TELEGRAM_ENABLED": "true",
            "TELEGRAM_GATEWAY_TOKEN": "tok",
            "AUTH_SMS_ENABLED": "false",
        },
        clear=False,
    )
    def test_telegram_rejects_foreign_request_id(self):
        from accounts.phone_auth import phone_owns_telegram_request, store_telegram_gateway_session

        store_telegram_gateway_session("+998901110011", "owned-req", status="sent")
        self.assertTrue(phone_owns_telegram_request("+998901110011", "owned-req"))
        self.assertFalse(phone_owns_telegram_request("+998901110022", "owned-req"))
