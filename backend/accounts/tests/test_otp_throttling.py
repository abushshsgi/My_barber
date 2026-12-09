"""OTP yuborish cheklovlari — 60s, soatlik/24s IP va telefon limitlari."""

from concurrent.futures import ThreadPoolExecutor, as_completed
from unittest.mock import patch

from django.conf import settings as django_settings
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.phone_auth import OTP_DAILY_SEND_LIMIT, OTP_RESEND_COOLDOWN_SECONDS, store_otp

_TEST_THROTTLE_RATES = {
    **django_settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
    "auth": "10000/minute",
    "anon": "10000/minute",
    "user": "10000/minute",
    "phone_send": "10000/minute",
    "phone_send_per_number": "10000/minute",
    "phone_verify": "10000/minute",
    "phone_verify_per_number": "10000/minute",
    "phone_check": "10000/minute",
}

_SEND = "/api/v1/auth/phone/send-code/"
_VERIFY = "/api/v1/auth/phone/verify/"
_STATUS = "/api/v1/auth/phone/send-status/"


@override_settings(
    DEBUG=True,
    SECURE_SSL_REDIRECT=False,
    OTP_EXPOSE_CODE=True,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "otp-throttle-tests",
        }
    },
    REST_FRAMEWORK={
        **django_settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": _TEST_THROTTLE_RATES,
    },
)
class OtpThrottlingTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        cache.clear()

    def tearDown(self):
        cache.clear()

    @patch("accounts.views_phone_auth.send_login_otp")
    @patch("accounts.views_phone_auth.generate_otp_code", return_value="1111")
    def test_first_send_succeeds_with_resend_after(self, _gen, _sms):
        res = self.client.post(_SEND, {"phone": "901200001"}, format="json")
        self.assertEqual(res.status_code, 200, res.content)
        body = res.json()
        self.assertEqual(body.get("resend_after"), OTP_RESEND_COOLDOWN_SECONDS)
        self.assertIn("next_resend_at", body)

    @patch("accounts.views_phone_auth.send_login_otp")
    @patch("accounts.views_phone_auth.generate_otp_code", return_value="2222")
    def test_resend_within_60_seconds_blocked(self, _gen, _sms):
        first = self.client.post(_SEND, {"phone": "901200002"}, format="json")
        self.assertEqual(first.status_code, 200)
        second = self.client.post(_SEND, {"phone": "901200002"}, format="json")
        self.assertEqual(second.status_code, 429)
        self.assertGreater(second.json().get("retry_after", 0), 0)

    @patch("accounts.views_phone_auth.send_login_otp")
    @patch("accounts.views_phone_auth.generate_otp_code", return_value="3333")
    @patch("accounts.phone_auth.time.time")
    def test_resend_after_cooldown(self, mock_time, _gen, _sms):
        mock_time.return_value = 1_000_000.0
        first = self.client.post(_SEND, {"phone": "901200003"}, format="json")
        self.assertEqual(first.status_code, 200)
        blocked = self.client.post(_SEND, {"phone": "901200003"}, format="json")
        self.assertEqual(blocked.status_code, 429)
        mock_time.return_value = 1_000_000.0 + OTP_RESEND_COOLDOWN_SECONDS + 1
        third = self.client.post(_SEND, {"phone": "901200003"}, format="json")
        self.assertEqual(third.status_code, 200, third.content)

    @patch("accounts.throttles.AuthIPThrottle.allow_request", return_value=True)
    @patch("accounts.throttles.PhoneSendThrottle.allow_request", return_value=True)
    @patch("accounts.throttles.PhoneScopedSendThrottle.allow_request", return_value=True)
    @patch("accounts.views_phone_auth.send_login_otp")
    @patch("accounts.views_phone_auth.generate_otp_code")
    def test_daily_limit_ten_per_phone(self, mock_gen, _sms, *_throttle_mocks):
        mock_gen.side_effect = [f"{i:04d}" for i in range(OTP_DAILY_SEND_LIMIT + 2)]
        phone = "901200004"
        for i in range(OTP_DAILY_SEND_LIMIT):
            with patch("accounts.phone_auth.time.time", return_value=2_000_000.0 + i * 120):
                res = self.client.post(_SEND, {"phone": phone}, format="json")
            self.assertEqual(res.status_code, 200, f"send {i}: {res.content}")
        with patch("accounts.phone_auth.time.time", return_value=2_000_000.0 + OTP_DAILY_SEND_LIMIT * 120):
            blocked = self.client.post(_SEND, {"phone": phone}, format="json")
        self.assertEqual(blocked.status_code, 429)
        self.assertIn("retry_after", blocked.json())

    @override_settings(
        REST_FRAMEWORK={
            **django_settings.REST_FRAMEWORK,
            "DEFAULT_THROTTLE_RATES": {
                **_TEST_THROTTLE_RATES,
                "phone_send": "20/hour",
                "phone_send_per_number": "5/hour",
            },
        },
    )
    @patch("accounts.views_phone_auth.send_login_otp")
    @patch("accounts.views_phone_auth.generate_otp_code")
    def test_ip_hourly_limit(self, mock_gen, _sms):
        mock_gen.side_effect = [f"{i:04d}" for i in range(25)]
        statuses = []
        for i in range(25):
            with patch("accounts.phone_auth.time.time", return_value=3_000_000.0 + i * 90):
                res = self.client.post(
                    _SEND,
                    {"phone": f"90120{i:04d}"},
                    format="json",
                )
            statuses.append(res.status_code)
        self.assertEqual(statuses.count(429), 5)

    @override_settings(
        REST_FRAMEWORK={
            **django_settings.REST_FRAMEWORK,
            "DEFAULT_THROTTLE_RATES": {
                **_TEST_THROTTLE_RATES,
                "phone_send_per_number": "5/hour",
            },
        },
    )
    @patch("accounts.views_phone_auth.send_login_otp")
    @patch("accounts.views_phone_auth.generate_otp_code")
    def test_phone_hourly_limit(self, mock_gen, _sms):
        mock_gen.side_effect = [f"{i:04d}" for i in range(8)]
        phone = "901200005"
        statuses = []
        for i in range(8):
            with patch("accounts.phone_auth.time.time", return_value=4_000_000.0 + i * 90):
                res = self.client.post(_SEND, {"phone": phone}, format="json")
            statuses.append(res.status_code)
        self.assertGreaterEqual(statuses.count(429), 3)

    @patch("accounts.views_phone_auth.send_login_otp")
    @patch("accounts.views_phone_auth.generate_otp_code", return_value="4444")
    def test_parallel_send_only_one_succeeds_per_cooldown(self, _gen, _sms):
        phone = "901200006"
        client = APIClient()

        def post_once():
            return client.post(_SEND, {"phone": phone}, format="json").status_code

        with ThreadPoolExecutor(max_workers=6) as pool:
            codes = [f.result() for f in as_completed(pool.submit(post_once) for _ in range(6))]
        self.assertEqual(codes.count(200), 1)
        self.assertEqual(codes.count(429), 5)

    def test_verify_locks_after_five_wrong_attempts(self):
        store_otp("+998901200007", "9999")
        for _ in range(5):
            res = self.client.post(
                _VERIFY,
                {"phone": "901200007", "code": "0000"},
                format="json",
            )
            self.assertIn(res.status_code, (400, 429))
        locked = self.client.post(
            _VERIFY,
            {"phone": "901200007", "code": "9999"},
            format="json",
        )
        self.assertEqual(locked.status_code, 429)
        self.assertIn("retry_after", locked.json())

    @patch("accounts.views_phone_auth.send_login_otp")
    @patch("accounts.views_phone_auth.generate_otp_code", side_effect=["5555", "7777"])
    def test_new_otp_invalidates_previous(self, _gen, _sms):
        with patch("accounts.phone_auth.time.time", return_value=5_000_000.0):
            self.client.post(_SEND, {"phone": "901200008"}, format="json")
        with patch("accounts.phone_auth.time.time", return_value=5_000_000.0 + 120):
            again = self.client.post(_SEND, {"phone": "901200008"}, format="json")
        self.assertEqual(again.status_code, 200, again.content)
        bad = self.client.post(
            _VERIFY,
            {"phone": "901200008", "code": "5555"},
            format="json",
        )
        self.assertEqual(bad.status_code, 400)

    @patch("accounts.views_phone_auth.send_login_otp")
    @patch("accounts.views_phone_auth.generate_otp_code", return_value="6666")
    def test_send_status_returns_retry_after(self, _gen, _sms):
        self.client.post(_SEND, {"phone": "901200009"}, format="json")
        status = self.client.post(_STATUS, {"phone": "901200009"}, format="json")
        self.assertEqual(status.status_code, 200)
        body = status.json()
        self.assertFalse(body.get("can_resend"))
        self.assertGreater(body.get("retry_after", 0), 0)