from unittest.mock import patch

from django.conf import settings as django_settings
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import ReferralAttribution, User
from accounts.phone_auth import store_otp
from accounts.referral import (
    apply_referral,
    build_invite_url,
    ensure_referral_code,
    normalize_referral_code,
    user_app_public_base,
)


def _make_user(phone_suffix: str) -> User:
    return User.objects.create_user(
        username=f"{phone_suffix}@phone.mysaloon.local",
        email=f"{phone_suffix}@phone.mysaloon.local",
        phone=f"+99890{phone_suffix}",
        password="unused",
    )


@override_settings(
    DEBUG=True,
    OTP_EXPOSE_CODE=True,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "referral-tests",
        }
    }
)
class ReferralServiceTests(TestCase):
    def test_ensure_referral_code_is_stable(self):
        user = _make_user("1112200")
        code = ensure_referral_code(user)
        self.assertEqual(len(code), 8)
        self.assertEqual(ensure_referral_code(user), code)

    def test_normalize_referral_code(self):
        self.assertEqual(normalize_referral_code("  ab23cd34 "), "AB23CD34")
        self.assertEqual(normalize_referral_code("ab-23"), "AB23")
        self.assertEqual(normalize_referral_code("ab10oi"), "AB")  # 1,0,O,I tashlab yuboriladi
        self.assertEqual(normalize_referral_code(None), "")

    def test_invite_url_skips_localhost_origin(self):
        import os
        from unittest import mock

        with mock.patch.dict(
            os.environ,
            {"FRONTEND_USER_ORIGIN": "http://localhost:3000,https://www.mysaloon.uz"},
            clear=False,
        ):
            self.assertEqual(user_app_public_base(), "https://www.mysaloon.uz")
            self.assertEqual(
                build_invite_url("HE8AER5M"),
                "https://www.mysaloon.uz/auth?ref=HE8AER5M",
            )

        with mock.patch.dict(
            os.environ,
            {"FRONTEND_USER_ORIGIN": "http://localhost:3000"},
            clear=False,
        ):
            self.assertEqual(user_app_public_base(), "https://mysaloon.uz")
            self.assertEqual(
                build_invite_url("HE8AER5M"),
                "https://mysaloon.uz/auth?ref=HE8AER5M",
            )

    def test_apply_referral_attributes_new_user(self):
        referrer = _make_user("1112201")
        code = ensure_referral_code(referrer)
        referee = _make_user("1112202")

        attribution = apply_referral(new_user=referee, code=code)

        self.assertIsNotNone(attribution)
        referee.refresh_from_db()
        referrer.refresh_from_db()
        self.assertEqual(referee.referred_by_id, referrer.pk)
        self.assertEqual(referrer.morph_referral_credits, 1)
        self.assertTrue(attribution.credit_granted)
        self.assertEqual(attribution.status, ReferralAttribution.Status.REWARDED)
        self.assertEqual(
            ReferralAttribution.objects.filter(referrer=referrer, referee=referee).count(),
            1,
        )
        from notifications.models import Notification

        note = Notification.objects.filter(user=referrer, type="referral_credit").first()
        self.assertIsNotNone(note)
        self.assertIn("1 ta generatsiya bepul", note.body)

    def test_self_referral_blocked(self):
        user = _make_user("1112203")
        code = ensure_referral_code(user)
        self.assertIsNone(apply_referral(new_user=user, code=code))
        user.refresh_from_db()
        self.assertIsNone(user.referred_by_id)

    def test_invalid_code_ignored(self):
        referee = _make_user("1112204")
        self.assertIsNone(apply_referral(new_user=referee, code="ZZZZ9999"))
        referee.refresh_from_db()
        self.assertIsNone(referee.referred_by_id)

    def test_already_attributed_referee_ignored(self):
        first = _make_user("1112205")
        second = _make_user("1112206")
        referee = _make_user("1112207")
        apply_referral(new_user=referee, code=ensure_referral_code(first))

        result = apply_referral(new_user=referee, code=ensure_referral_code(second))

        self.assertIsNone(result)
        referee.refresh_from_db()
        self.assertEqual(referee.referred_by_id, first.pk)


_REFERRAL_API_THROTTLE_RATES = {
    **django_settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
    "auth": "10000/minute",
    "anon": "10000/minute",
    "phone_send": "10000/minute",
    "phone_send_per_number": "10000/minute",
    "phone_verify": "10000/minute",
    "phone_verify_per_number": "10000/minute",
}


@override_settings(
    DEBUG=True,
    OTP_EXPOSE_CODE=True,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "referral-api-tests",
        }
    },
    REST_FRAMEWORK={
        **django_settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": _REFERRAL_API_THROTTLE_RATES,
    },
)
class ReferralApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        from ai.models import MorphAiSettings

        settings_row = MorphAiSettings.load()
        if not settings_row.referral_generation_enabled:
            settings_row.referral_generation_enabled = True
            settings_row.save(update_fields=["referral_generation_enabled"])

    def test_me_referral_returns_code_and_link(self):
        user = _make_user("1112210")
        self.client.force_authenticate(user=user)
        res = self.client.get("/api/v1/users/me/referral/")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(len(body["code"]), 8)
        self.assertIn(f"ref={body['code']}", body["invite_url"])
        self.assertEqual(body["invite_count"], 0)
        self.assertEqual(body["invites"], [])
        self.assertEqual(body["referral_credits"], 0)
        self.assertEqual(body["credit_per_invite"], 1)

    def test_each_invite_grants_one_generation_credit(self):
        referrer = _make_user("1112220")
        code = ensure_referral_code(referrer)
        for i in range(3):
            referee = _make_user(f"111223{i}")
            referee.full_name = f"Do'st {i}"
            referee.save(update_fields=["full_name"])
            apply_referral(new_user=referee, code=code)

        referrer.refresh_from_db()
        self.client.force_authenticate(user=referrer)
        before = self.client.get("/api/v1/users/me/referral/")
        self.assertEqual(before.status_code, 200)
        body = before.json()
        self.assertEqual(body["invite_count"], 3)
        self.assertEqual(body["referral_credits"], 3)
        self.assertEqual(len(body["invites"]), 3)
        self.assertEqual(body["invites"][0]["full_name"], "Do'st 2")

        referrer.refresh_from_db()
        self.assertEqual(referrer.morph_referral_credits, 3)

    def test_me_referral_requires_auth(self):
        res = self.client.get("/api/v1/users/me/referral/")
        self.assertIn(res.status_code, (401, 403))

    @patch("accounts.views_phone_auth.generate_otp_code", return_value="1111")
    def test_signup_with_referral_code_attributes(self, _mock):
        referrer = _make_user("1112211")
        code = ensure_referral_code(referrer)

        send = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "912223344"},
            format="json",
        )
        self.assertEqual(send.status_code, 200)
        verify = self.client.post(
            "/api/v1/auth/phone/verify/",
            {
                "phone": "912223344",
                "code": "1111",
                "referral_code": code.lower(),
            },
            format="json",
        )
        self.assertEqual(verify.status_code, 200)
        self.assertTrue(verify.json()["is_new_user"])
        new_user = User.objects.get(phone="+998912223344")
        self.assertEqual(new_user.referred_by_id, referrer.pk)

    @patch("accounts.views_phone_auth.generate_otp_code", return_value="2222")
    def test_signup_invalid_referral_code_still_succeeds(self, _mock):
        send = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "913334455"},
            format="json",
        )
        verify = self.client.post(
            "/api/v1/auth/phone/verify/",
            {
                "phone": "913334455",
                "code": "2222",
                "referral_code": "NOPE0000",
            },
            format="json",
        )
        self.assertEqual(verify.status_code, 200)
        new_user = User.objects.get(phone="+998913334455")
        self.assertIsNone(new_user.referred_by_id)

    @patch("accounts.views_phone_auth.generate_otp_code", return_value="3333")
    def test_existing_user_login_ignores_referral_code(self, _mock):
        referrer = _make_user("1112212")
        code = ensure_referral_code(referrer)
        existing = _make_user("1112213")

        send = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "901112213"},
            format="json",
        )
        self.assertEqual(send.status_code, 200)
        verify = self.client.post(
            "/api/v1/auth/phone/verify/",
            {
                "phone": "901112213",
                "code": "3333",
                "referral_code": code,
            },
            format="json",
        )
        self.assertEqual(verify.status_code, 200)
        self.assertFalse(verify.json()["is_new_user"])
        existing.refresh_from_db()
        self.assertIsNone(existing.referred_by_id)
        self.assertFalse(
            ReferralAttribution.objects.filter(referee=existing).exists()
        )


@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "referral-admin-tryon-tests",
        }
    }
)
class AdminReferralTryonTests(TestCase):
    def setUp(self):
        from accounts.admin_auth import AdminPrincipal
        from accounts.models import AdminAccount

        admin = AdminAccount.objects.create(email="admin-tryon@test.uz", password="secret")
        self.client = APIClient()
        self.client.force_authenticate(user=AdminPrincipal(admin))

    def test_lists_invites_tries_and_usage(self):
        referrer = _make_user("1112301")
        referrer.full_name = "Ali Valiyev"
        referrer.save(update_fields=["full_name"])
        code = ensure_referral_code(referrer)
        first = _make_user("1112302")
        first.full_name = "Do'st Bir"
        first.save(update_fields=["full_name"])
        second = _make_user("1112303")
        apply_referral(new_user=first, code=code)
        apply_referral(new_user=second, code=code)
        referrer.morph_referral_credits = 1
        referrer.save(update_fields=["morph_referral_credits"])

        plain = _make_user("1112304")
        ReferralAttribution.objects.create(
            referrer=plain,
            referee=_make_user("1112305"),
            code_used="NOCREDIT",
            credit_granted=False,
        )

        res = self.client.get("/api/v1/admin/statistics/referral-tryon/")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["summary"]["referrers"], 2)
        self.assertEqual(body["summary"]["friends"], 3)
        self.assertEqual(body["summary"]["tries_granted"], 2)
        self.assertEqual(body["summary"]["tries_used"], 1)
        self.assertEqual(body["summary"]["tries_left"], 1)
        self.assertEqual(body["summary"]["referrers_used"], 1)
        self.assertEqual(body["summary"]["referrers_without_try"], 1)

        ali = next(row for row in body["results"] if row["user_id"] == referrer.pk)
        self.assertEqual(ali["full_name"], "Ali Valiyev")
        self.assertEqual(ali["friends_count"], 2)
        self.assertEqual(ali["tries_granted"], 2)
        self.assertEqual(ali["tries_used"], 1)
        self.assertEqual(ali["tries_left"], 1)
        self.assertEqual(ali["usage"], "used")
        self.assertEqual(len(ali["friends"]), 2)
        self.assertTrue(all(friend["try_granted"] for friend in ali["friends"]))

        used = self.client.get("/api/v1/admin/statistics/referral-tryon/?used=yes&q=Ali")
        self.assertEqual(used.status_code, 200)
        self.assertEqual(used.json()["count"], 1)
        self.assertEqual(used.json()["results"][0]["user_id"], referrer.pk)

        unused = self.client.get("/api/v1/admin/statistics/referral-tryon/?used=none")
        self.assertEqual(unused.status_code, 200)
        self.assertEqual(unused.json()["count"], 1)
        self.assertEqual(unused.json()["results"][0]["user_id"], plain.pk)

    def test_requires_admin(self):
        user = _make_user("1112306")
        client = APIClient()
        client.force_authenticate(user=user)
        res = client.get("/api/v1/admin/statistics/referral-tryon/")
        self.assertIn(res.status_code, (401, 403))
