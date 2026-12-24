"""Admin: ro'yxatdan o'tish usuli klassifikatsiyasi, analitika va filtrlar."""

from __future__ import annotations

from datetime import timedelta

from django.contrib.auth.hashers import make_password
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.admin_auth import AdminPrincipal
from accounts.models import AdminAccount, User
from control_panel.user_registration import (
    annotate_registration,
    build_registration_fields,
    identity_count,
    registration_info,
)

SECRET_KEYS = ("password", "google_sub", "refresh_jti", "token", "access_token", "refresh_token")


def _mk(username: str, **kw) -> User:
    kw.setdefault("email", username)
    kw.setdefault("password", make_password(None))
    kw.setdefault("role", User.Role.USER)
    return User.objects.create(username=username, **kw)


@override_settings(
    SECURE_SSL_REDIRECT=False,
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
)
class RegistrationAnalyticsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = AdminAccount.objects.create(
            email="admin-reg@mysaloon.test", password=make_password("AdminPass123!"), is_active=True
        )
        self.client.force_authenticate(user=AdminPrincipal(self.admin))
        now = timezone.now()

        # Recorded (yangi oqim)
        self.rec_google = _mk(
            "rg@example.com", google_sub="sub-rg", signup_provider="google",
            email_verified_at=now, full_name="Recorded Google",
        )
        self.rec_telegram = _mk(
            "998901000001@phone.mysaloon.local", phone="+998901000001",
            signup_provider="telegram", full_name="Recorded Telegram",
        )
        self.rec_email = _mk(
            "re@example.com", signup_provider="email", email_verified_at=now, full_name="Recorded Email",
        )
        # Telegram orqali ro'yxatdan o'tib, keyin Google bog'lagan — recorded ustun turadi.
        self.rec_tg_linked_google = _mk(
            "linked@example.com", phone="+998901000002", google_sub="sub-linked",
            signup_provider="telegram", email_verified_at=now, full_name="TG then Google",
        )

        # Legacy (signup_provider bo'sh)
        self.leg_google = _mk("lg@example.com", google_sub="sub-lg", email_verified_at=now)
        self.leg_phone = _mk("998901000003@phone.mysaloon.local", phone="+998901000003")
        self.leg_email = _mk(
            "le@example.com", email_verified_at=now, password=make_password("Pass12345!")
        )
        self.leg_ambiguous = _mk(
            "amb@example.com", phone="+998901000004", google_sub="sub-amb", email_verified_at=now
        )
        self.leg_phone_and_email = _mk("pe@example.com", phone="+998901000005")

        old = now - timedelta(days=45)
        User.objects.filter(pk=self.leg_google.pk).update(date_joined=old)

    # --- klassifikatsiya --------------------------------------------------------

    def test_python_classification(self):
        cases = {
            self.rec_google: ("google", "recorded"),
            self.rec_telegram: ("telegram", "recorded"),
            self.rec_email: ("email", "recorded"),
            self.rec_tg_linked_google: ("telegram", "recorded"),
            self.leg_google: ("google", "inferred"),
            self.leg_phone: ("telegram", "inferred"),
            self.leg_email: ("email", "inferred"),
            self.leg_ambiguous: ("unknown", "unknown"),
            self.leg_phone_and_email: ("unknown", "unknown"),
        }
        for user, expected in cases.items():
            self.assertEqual(registration_info(user), expected, user.username)

    def test_sql_matches_python(self):
        rows = annotate_registration(User.objects.all()).values_list(
            "pk", "reg_method", "reg_source", "auth_methods_count"
        )
        for pk, method, source, count in rows:
            user = User.objects.get(pk=pk)
            fields = build_registration_fields(user)
            self.assertEqual((method, source), registration_info(user), user.username)
            self.assertEqual(count, identity_count(fields["auth_methods"]), user.username)
            self.assertEqual(count >= 2, fields["multiple_providers"], user.username)

    def test_multiple_providers(self):
        self.assertTrue(build_registration_fields(self.rec_tg_linked_google)["multiple_providers"])
        self.assertTrue(build_registration_fields(self.leg_ambiguous)["multiple_providers"])
        self.assertFalse(build_registration_fields(self.rec_google)["multiple_providers"])
        self.assertFalse(build_registration_fields(self.rec_telegram)["multiple_providers"])
        self.assertEqual(build_registration_fields(self.rec_email)["auth_methods"], ["email_otp"])
        # Parol + email OTP — bitta email identifikatori, "bir nechta" emas.
        leg_email = build_registration_fields(self.leg_email)
        self.assertEqual(leg_email["auth_methods"], ["password", "email_otp"])
        self.assertFalse(leg_email["multiple_providers"])

    # --- analitika --------------------------------------------------------------

    def test_analytics_counts_match_database(self):
        res = self.client.get("/api/v1/admin/users/registration-analytics/", {"range": "30d"})
        self.assertEqual(res.status_code, 200)
        s = res.data["summary"]
        # leg_google 45 kun oldin — 30 kunlik davrga kirmaydi.
        self.assertEqual(s["total"], 8)
        self.assertEqual(s["google"], 1)
        self.assertEqual(s["telegram"], 3)
        self.assertEqual(s["email"], 2)
        self.assertEqual(s["unknown"], 2)
        self.assertEqual(s["recorded"], 4)
        self.assertEqual(s["inferred"], 2)
        self.assertEqual(s["multiple"], 2)
        self.assertEqual(res.data["periods"]["all_time"], User.objects.filter(role=User.Role.USER).count())
        self.assertEqual(res.data["periods"]["today"], 8)
        pct = {m["method"]: m["percent"] for m in res.data["methods"]}
        self.assertEqual(pct["telegram"], 37.5)
        self.assertEqual(len(res.data["trend"]), 30)
        self.assertEqual(sum(p["total"] for p in res.data["trend"]), 8)

    def test_analytics_date_ranges(self):
        res_year = self.client.get("/api/v1/admin/users/registration-analytics/", {"range": "year"})
        self.assertEqual(res_year.status_code, 200)

        old_day = (timezone.localdate() - timedelta(days=45)).isoformat()
        res = self.client.get(
            "/api/v1/admin/users/registration-analytics/",
            {"range": "custom", "date_from": old_day, "date_to": old_day},
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["summary"]["total"], 1)
        self.assertEqual(res.data["summary"]["google"], 1)

        res_today = self.client.get("/api/v1/admin/users/registration-analytics/", {"range": "today"})
        self.assertEqual(res_today.data["summary"]["total"], 8)

        bad = self.client.get(
            "/api/v1/admin/users/registration-analytics/",
            {"range": "custom", "date_from": "2026-05-10", "date_to": "2026-05-01"},
        )
        self.assertEqual(bad.status_code, 400)
        self.assertEqual(
            self.client.get("/api/v1/admin/users/registration-analytics/", {"range": "custom"}).status_code,
            400,
        )

    def test_long_range_uses_monthly_buckets(self):
        start = (timezone.localdate() - timedelta(days=200)).isoformat()
        res = self.client.get(
            "/api/v1/admin/users/registration-analytics/", {"range": "custom", "date_from": start}
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["range"]["granularity"], "month")
        self.assertEqual(sum(p["total"] for p in res.data["trend"]), 9)

    # --- ro'yxat filtrlari --------------------------------------------------------

    def _ids(self, params: dict) -> set[int]:
        res = self.client.get("/api/v1/admin/users/", params)
        self.assertEqual(res.status_code, 200)
        return {row["id"] for row in res.data["results"]}

    def test_list_registration_filter(self):
        self.assertEqual(
            self._ids({"registration_method": "google"}), {self.rec_google.id, self.leg_google.id}
        )
        self.assertEqual(
            self._ids({"registration_method": "telegram"}),
            {self.rec_telegram.id, self.rec_tg_linked_google.id, self.leg_phone.id},
        )
        self.assertEqual(
            self._ids({"registration_method": "unknown"}),
            {self.leg_ambiguous.id, self.leg_phone_and_email.id},
        )
        self.assertEqual(
            self._ids({"registration_method": "multiple"}),
            {self.rec_tg_linked_google.id, self.leg_ambiguous.id},
        )

    def test_list_other_filters_search_and_pagination(self):
        self.assertNotIn(self.leg_phone.id, self._ids({"email_verified": "true"}))
        self.assertIn(self.rec_email.id, self._ids({"email_verified": "true"}))
        self.assertEqual(
            self._ids({"has_phone": "true"}),
            {
                self.rec_telegram.id, self.rec_tg_linked_google.id, self.leg_phone.id,
                self.leg_ambiguous.id, self.leg_phone_and_email.id,
            },
        )
        User.objects.filter(pk=self.rec_email.pk).update(last_login=timezone.now())
        self.assertEqual(self._ids({"last_login": "7d"}), {self.rec_email.id})
        self.assertNotIn(self.rec_email.id, self._ids({"last_login": "never"}))

        self.assertEqual(self._ids({"q": "+998901000003"}), {self.leg_phone.id})
        self.assertEqual(self._ids({"q": "Recorded Email"}), {self.rec_email.id})
        # ID qidiruvi mavjud xatti-harakat: ID yoki matn maydonlaridagi moslik.
        self.assertIn(self.rec_google.id, self._ids({"q": str(self.rec_google.id)}))

        page1 = self.client.get("/api/v1/admin/users/", {"page_size": 4, "page": 1})
        page3 = self.client.get("/api/v1/admin/users/", {"page_size": 4, "page": 3})
        self.assertEqual(page1.data["count"], 9)
        self.assertEqual(len(page1.data["results"]), 4)
        self.assertEqual(len(page3.data["results"]), 1)

    def test_list_rows_expose_registration_without_secrets(self):
        res = self.client.get("/api/v1/admin/users/", {"q": "TG then Google"})
        row = res.data["results"][0]
        self.assertEqual(row["registration_method"], "telegram")
        self.assertEqual(row["registration_method_source"], "recorded")
        self.assertEqual(row["auth_methods"], ["google", "telegram"])
        self.assertTrue(row["multiple_providers"])
        for key in SECRET_KEYS:
            self.assertNotIn(key, row)

    def test_detail_includes_registration(self):
        res = self.client.get(f"/api/v1/admin/users/{self.leg_ambiguous.id}/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["registration_method"], "unknown")
        self.assertEqual(res.data["registration_method_source"], "unknown")
        self.assertIn("sessions", res.data)
        for key in SECRET_KEYS:
            self.assertNotIn(key, res.data)

    # --- ruxsatlar ----------------------------------------------------------------

    def test_unauthorized_access_denied(self):
        anon = APIClient()
        self.assertIn(
            anon.get("/api/v1/admin/users/registration-analytics/").status_code, (401, 403)
        )
        customer = APIClient()
        customer.force_authenticate(user=self.rec_email)
        self.assertIn(
            customer.get("/api/v1/admin/users/registration-analytics/").status_code, (401, 403)
        )
        self.assertIn(customer.get("/api/v1/admin/users/").status_code, (401, 403))


@override_settings(SECURE_SSL_REDIRECT=False)
class SignupProviderRecordingTests(TestCase):
    def test_flows_record_signup_provider(self):
        from accounts.google_auth import GoogleProfile, get_or_create_user_from_google
        from accounts.views_email_otp_auth import _get_or_create_user_by_email
        from accounts.views_phone_auth import _get_or_create_user_by_phone

        phone_user, created = _get_or_create_user_by_phone("+998907770011")
        self.assertTrue(created)
        self.assertEqual(phone_user.signup_provider, "telegram")

        email_user, created = _get_or_create_user_by_email("fresh-otp@example.com")
        self.assertTrue(created)
        self.assertEqual(email_user.signup_provider, "email")

        profile = GoogleProfile(
            sub="sub-fresh", email="fresh-g@example.com", email_verified=True,
            full_name="Fresh G", first_name="Fresh", last_name="G",
        )
        g_user, created = get_or_create_user_from_google(profile)
        self.assertTrue(created)
        self.assertEqual(g_user.signup_provider, "google")

        # Mavjud telefon akkauntiga Google bog'lansa, asl provayder o'zgarmaydi.
        phone_user.refresh_from_db()
        self.assertEqual(phone_user.signup_provider, "telegram")
