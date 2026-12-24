from unittest.mock import patch

from django.conf import settings as django_settings
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User
from accounts.phone_auth import normalize_uz_phone, store_otp
from barbers.models import Barber

_TEST_THROTTLE_RATES = {
    **django_settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
    "auth": "10000/minute",
    "barber_check": "10000/minute",
    "anon": "10000/minute",
    "user": "10000/minute",
    "phone_send": "10000/minute",
    "phone_send_per_number": "10000/minute",
    "phone_verify": "10000/minute",
    "phone_verify_per_number": "10000/minute",
    "phone_check": "10000/minute",
}


@override_settings(
    DEBUG=True,
    OTP_EXPOSE_CODE=True,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "phone-auth-tests",
        }
    },
    REST_FRAMEWORK={
        **django_settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": _TEST_THROTTLE_RATES,
    },
)
class PhoneAuthTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        cache.clear()

    def tearDown(self):
        cache.clear()

    def test_phone_change_is_disabled_even_after_reauth(self):
        user = User.objects.create_user(
            username="phone-change@test",
            email="phone-change@test.com",
            password="correct-horse-battery",
        )
        user.phone = "+998901112233"
        user.save(update_fields=["phone"])
        self.client.force_authenticate(user=user)
        reauth = self.client.post(
            "/api/v1/auth/account/reverify/",
            {"password": "correct-horse-battery"},
            format="json",
        )
        self.assertEqual(reauth.status_code, 200, reauth.content)
        changed = self.client.post(
            "/api/v1/auth/phone/change/",
            {"phone": "901112244", "code": "2468"},
            format="json",
        )
        self.assertEqual(changed.status_code, 403, changed.content)
        self.assertEqual(changed.json().get("error_code"), "PHONE_CHANGE_DISABLED")
        user.refresh_from_db()
        self.assertEqual(user.phone, "+998901112233")

    def test_profile_patch_cannot_change_login_identifiers(self):
        user = User.objects.create_user(
            username="ident@test",
            email="ident@test.com",
            password="correct-horse-battery",
        )
        user.phone = "+998901112233"
        user.save(update_fields=["phone"])
        self.client.force_authenticate(user=user)
        res = self.client.patch(
            "/api/v1/users/me/",
            {"phone": "+998901119999", "email": "victim@gmail.com", "full_name": "Ali Valiyev"},
            format="json",
        )
        self.assertEqual(res.status_code, 200, res.content)
        user.refresh_from_db()
        self.assertEqual(user.phone, "+998901112233")
        self.assertEqual(user.email, "ident@test.com")
        self.assertEqual(user.full_name, "Ali Valiyev")

    def test_email_send_failure_does_not_leak_code(self):
        user = User.objects.create_user(
            username="mail-fail@test",
            email="mail-fail@test.com",
            password="correct-horse-battery",
        )
        self.client.force_authenticate(user=user)
        with patch(
            "accounts.email_views.send_customer_email_verification",
            return_value=(False, "smtp down"),
        ):
            res = self.client.post(
                "/api/v1/users/me/email/send-code/",
                {"email": "someone@gmail.com"},
                format="json",
            )
        self.assertEqual(res.status_code, 503, res.content)
        body = res.json()
        self.assertNotIn("debug_code", body)
        self.assertNotIn("email_error", body)
        verify = self.client.post("/api/v1/users/me/email/verify/", {"code": "000000"}, format="json")
        self.assertEqual(verify.status_code, 400)
        user.refresh_from_db()
        self.assertEqual(user.email, "mail-fail@test.com")

    def test_verified_email_allows_email_otp_login_to_same_account(self):
        user = User.objects.create_user(
            username="mail-ok@test",
            email="mail-ok@test.com",
            password="correct-horse-battery",
        )
        user.phone = "+998901117777"
        user.save(update_fields=["phone"])
        self.client.force_authenticate(user=user)
        with patch("accounts.email_views.generate_email_otp", return_value="135790"), patch(
            "accounts.email_views.send_customer_email_verification", return_value=(True, None)
        ):
            sent = self.client.post(
                "/api/v1/users/me/email/send-code/",
                {"email": "Real.Owner@Gmail.com"},
                format="json",
            )
        self.assertEqual(sent.status_code, 200, sent.content)
        verified = self.client.post(
            "/api/v1/users/me/email/verify/", {"code": "135790"}, format="json"
        )
        self.assertEqual(verified.status_code, 200, verified.content)
        user.refresh_from_db()
        self.assertEqual(user.email, "real.owner@gmail.com")
        self.assertIsNotNone(user.email_verified_at)
        self.assertEqual(user.phone, "+998901117777")

        from accounts.views_email_otp_auth import _get_or_create_user_by_email

        same, is_new = _get_or_create_user_by_email("real.owner@gmail.com")
        self.assertFalse(is_new)
        self.assertEqual(same.pk, user.pk)

    def test_normalize_uz_phone(self):
        self.assertEqual(normalize_uz_phone("901234567"), "+998901234567")
        self.assertEqual(normalize_uz_phone("+998901234567"), "+998901234567")
        self.assertIsNone(normalize_uz_phone("123"))

    @patch("accounts.views_phone_auth.generate_otp_code", return_value="1357")
    def test_send_code_and_verify_creates_user(self, _mock):
        res = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "901112233"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertNotIn("debug_code", res.json())
        self.assertNotIn("registered", res.json())

        verify = self.client.post(
            "/api/v1/auth/phone/verify/",
            {"phone": "901112233", "code": "1357"},
            format="json",
        )
        self.assertEqual(verify.status_code, 200)
        body = verify.json()
        self.assertTrue(body["access"])
        self.assertTrue(body["refresh"])
        self.assertTrue(body["is_new_user"])
        self.assertEqual(body["user"]["phone"], "+998901112233")
        self.assertTrue(User.objects.filter(phone="+998901112233").exists())

    def test_verify_existing_user_not_new(self):
        User.objects.create_user(
            username="901223344@phone.mysaloon.local",
            email="901223344@phone.mysaloon.local",
            phone="+998901223344",
            password="unused",
        )
        store_otp("+998901223344", "4321")
        res = self.client.post(
            "/api/v1/auth/phone/verify/",
            {"phone": "901223344", "code": "4321"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.json()["is_new_user"])

    def test_register_intent_blocks_existing_phone(self):
        User.objects.create_user(
            username="901888999@phone.mysaloon.local",
            email="901888999@phone.mysaloon.local",
            phone="+998901888999",
            password="unused",
        )
        send = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "901888999", "intent": "register"},
            format="json",
        )
        self.assertEqual(send.status_code, 400)
        self.assertIn("allaqachon", send.json()["detail"].lower())

        store_otp("+998901888999", "2468")
        verify = self.client.post(
            "/api/v1/auth/phone/verify/",
            {"phone": "901888999", "code": "2468", "intent": "register"},
            format="json",
        )
        self.assertEqual(verify.status_code, 400)

    @patch("accounts.views_phone_auth.generate_otp_code", return_value="4242")
    def test_only_one_user_per_phone_after_repeated_login(self, _mock):
        send = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "901777888", "intent": "register"},
            format="json",
        )
        self.assertEqual(send.status_code, 200)
        self.assertNotIn("debug_code", send.json())
        code = "4242"

        first = self.client.post(
            "/api/v1/auth/phone/verify/",
            {"phone": "901777888", "code": code, "intent": "register"},
            format="json",
        )
        self.assertEqual(first.status_code, 200)
        self.assertTrue(first.json()["is_new_user"])

        store_otp("+998901777888", "1357")
        second = self.client.post(
            "/api/v1/auth/phone/verify/",
            {"phone": "901777888", "code": "1357", "intent": "login"},
            format="json",
        )
        self.assertEqual(second.status_code, 200)
        self.assertFalse(second.json()["is_new_user"])
        self.assertEqual(
            User.objects.filter(phone="+998901777888").count(),
            1,
        )

    def test_barber_only_phone_rejected(self):
        Barber.objects.create(
            email="barber@test.com",
            username="barber@test.com",
            phone="+998909998877",
            password="unused-hash",
        )
        res = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "909998877"},
            format="json",
        )
        self.assertEqual(res.status_code, 400)

    def test_barber_only_phone_rejected_on_verify(self):
        Barber.objects.create(
            email="barber2@test.com",
            username="barber2@test.com",
            phone="+998909887766",
            password="unused-hash",
        )
        store_otp("+998909887766", "9876")
        verify = self.client.post(
            "/api/v1/auth/phone/verify/",
            {"phone": "909887766", "code": "9876", "intent": "login"},
            format="json",
        )
        self.assertEqual(verify.status_code, 400)
        self.assertIn("sartarosh", verify.json()["detail"].lower())
        self.assertFalse(User.objects.filter(phone="+998909887766").exists())

    def test_barber_phone_format_normalized_on_lookup(self):
        Barber.objects.create(
            email="barber3@test.com",
            username="barber3@test.com",
            phone="+998909776655",
            password="unused-hash",
        )
        res = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "+998909776655"},
            format="json",
        )
        self.assertEqual(res.status_code, 400)

    def test_register_intent_race_returns_error_not_login(self):
        User.objects.create_user(
            username="901999000@phone.mysaloon.local",
            email="901999000@phone.mysaloon.local",
            phone="+998901999000",
            password="unused",
        )
        store_otp("+998901999000", "8642")
        verify = self.client.post(
            "/api/v1/auth/phone/verify/",
            {"phone": "901999000", "code": "8642", "intent": "register"},
            format="json",
        )
        self.assertEqual(verify.status_code, 400)
        self.assertIn("allaqachon", verify.json()["detail"].lower())

    def test_phone_check_and_password_login(self):
        User.objects.create_user(
            username="901334455@phone.mysaloon.local",
            email="901334455@phone.mysaloon.local",
            phone="+998901334455",
            password="securepass1",
        )
        check = self.client.post(
            "/api/v1/auth/phone/check/",
            {"phone": "901334455"},
            format="json",
        )
        self.assertEqual(check.status_code, 200)
        self.assertEqual(check.json()["next"], "password")
        self.assertNotIn("registered", check.json())

        bad = self.client.post(
            "/api/v1/auth/phone/password-login/",
            {"phone": "901334455", "password": "wrong"},
            format="json",
        )
        self.assertEqual(bad.status_code, 400)

        ok = self.client.post(
            "/api/v1/auth/phone/password-login/",
            {"phone": "901334455", "password": "securepass1"},
            format="json",
        )
        self.assertEqual(ok.status_code, 200)
        self.assertFalse(ok.json()["is_new_user"])
        self.assertTrue(ok.json()["user"]["has_password"])

    def test_set_password_after_otp(self):
        store_otp("+998901445566", "5678")
        verify = self.client.post(
            "/api/v1/auth/phone/verify/",
            {"phone": "901445566", "code": "5678"},
            format="json",
        )
        token = verify.json()["access"]
        self.assertFalse(verify.json()["user"]["has_password"])

        set_pw = self.client.post(
            "/api/v1/auth/phone/set-password/",
            {"password": "mynewpass1"},
            format="json",
            HTTP_AUTHORIZATION=f"Bearer {token}",
        )
        self.assertEqual(set_pw.status_code, 200)
        self.assertTrue(set_pw.json()["user"]["has_password"])

        login = self.client.post(
            "/api/v1/auth/phone/password-login/",
            {"phone": "901445566", "password": "mynewpass1"},
            format="json",
        )
        self.assertEqual(login.status_code, 200)

    def test_me_requires_token(self):
        store_otp("+998907776655", "1111")
        verify = self.client.post(
            "/api/v1/auth/phone/verify/",
            {"phone": "907776655", "code": "1111"},
            format="json",
        )
        token = verify.json()["access"]
        me = self.client.get(
            "/api/v1/users/me/",
            HTTP_AUTHORIZATION=f"Bearer {token}",
        )
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["phone"], "+998907776655")
        self.assertFalse(me.json()["require_profile_location"])

    def test_resend_blocked_returns_retry_after(self):
        first = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "901556677"},
            format="json",
        )
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.json().get("resend_after"), 60)

        second = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "901556677"},
            format="json",
        )
        self.assertEqual(second.status_code, 429)
        self.assertIn("retry_after", second.json())
        self.assertGreater(second.json()["retry_after"], 0)

    def test_password_login_lockout_after_failures(self):
        User.objects.create_user(
            username="901667788@phone.mysaloon.local",
            email="901667788@phone.mysaloon.local",
            phone="+998901667788",
            password="securepass1",
        )
        for _ in range(5):
            res = self.client.post(
                "/api/v1/auth/phone/password-login/",
                {"phone": "901667788", "password": "wrong"},
                format="json",
            )
            self.assertEqual(res.status_code, 400)

        locked = self.client.post(
            "/api/v1/auth/phone/password-login/",
            {"phone": "901667788", "password": "wrong"},
            format="json",
        )
        self.assertEqual(locked.status_code, 429)
        self.assertIn("retry_after", locked.json())


class CustomerDashboardTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="901990011@phone.mysaloon.local",
            email="901990011@phone.mysaloon.local",
            phone="+998901990011",
            password="unused",
            full_name="Test Mijoz",
        )

    def _auth(self):
        from rest_framework_simplejwt.tokens import RefreshToken

        token = str(RefreshToken.for_user(self.user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def test_dashboard_requires_auth(self):
        res = self.client.get("/api/v1/users/me/dashboard/")
        self.assertIn(res.status_code, (401, 403))

    def test_dashboard_returns_shared_account_payload(self):
        self._auth()
        res = self.client.get("/api/v1/users/me/dashboard/")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["verified"])
        self.assertEqual(body["user"]["full_name"], "Test Mijoz")
        self.assertIn("wallet_number", body["wallet"])
        self.assertIn("balance", body["wallet"])
        self.assertIn("has_active", body["subscription"])
        self.assertIn("usage", body["subscription"])
        self.assertEqual(body["morph"]["photo_count"], 0)
        self.assertEqual(body["morph"]["photo_limit"], 60)
        self.assertEqual(body["morph"]["history"], [])
        self.assertEqual(body["mysaloon"]["upcoming_bookings"], 0)
        self.assertEqual(body["mysaloon"]["favorites"], 0)

    def test_barber_token_cannot_read_customer_dashboard(self):
        from barbers.barber_auth import encode_barber_tokens
        from barbers.models import Barber

        barber = Barber.objects.create(
            email="dash-barber@test.uz",
            username="dash-barber@test.uz",
            full_name="Barber Dash",
            password="unused-hash",
            is_active=True,
        )
        access, _refresh = encode_barber_tokens(barber.id)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        res = self.client.get("/api/v1/users/me/dashboard/")
        self.assertEqual(res.status_code, 403)
