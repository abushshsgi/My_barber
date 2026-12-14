"""Admin user auth visibility — security + filters + actions."""

from __future__ import annotations

from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.hashers import make_password
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.admin_auth import AdminPrincipal
from accounts.models import AdminAccount, User
from control_panel.models import AuditLog
from control_panel.user_auth_visibility import build_user_auth_summary


@override_settings(
    SECURE_SSL_REDIRECT=False,
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
)
class AdminUserAuthVisibilityTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = AdminAccount.objects.create(
            email="admin-auth-vis@mysaloon.test",
            password=make_password("AdminPass123!"),
            is_active=True,
        )
        self.client.force_authenticate(user=AdminPrincipal(self.admin))

        self.google_user = User.objects.create(
            username="g-auth@example.com",
            email="g-auth@example.com",
            google_sub="google-sub-auth-1",
            full_name="Google User",
            role=User.Role.USER,
            password=make_password(None),
            email_verified_at=timezone.now(),
            date_joined=timezone.now() - timedelta(days=2),
        )
        self.telegram_user = User.objects.create(
            username="901998877@phone.mysaloon.local",
            email="901998877@phone.mysaloon.local",
            phone="+998901998877",
            full_name="Telegram Phone User",
            role=User.Role.USER,
            password=make_password(None),
            date_joined=timezone.now() - timedelta(days=1),
        )
        self.email_otp_user = User.objects.create(
            username="otp@example.com",
            email="otp@example.com",
            full_name="Email OTP User",
            role=User.Role.USER,
            password=make_password(None),
            email_verified_at=timezone.now(),
            date_joined=timezone.now(),
        )
        self.multi_user = User.objects.create(
            username="multi@example.com",
            email="multi@example.com",
            phone="+998901112233",
            google_sub="google-sub-multi",
            full_name="Multi Provider",
            role=User.Role.USER,
            password=make_password("UserPass123!"),
            email_verified_at=timezone.now(),
            date_joined=timezone.now(),
        )

    def test_auth_summary_matrix(self):
        g = build_user_auth_summary(self.google_user)
        self.assertTrue(g["has_google"])
        self.assertFalse(g["has_phone"])
        self.assertFalse(g["has_password"])
        self.assertEqual(g["signup_method"], "google")
        self.assertIn("google", g["linked_providers"])

        t = build_user_auth_summary(self.telegram_user)
        self.assertTrue(t["has_telegram"])
        self.assertTrue(t["has_phone"])
        self.assertEqual(t["signup_method"], "phone")

        e = build_user_auth_summary(self.email_otp_user)
        self.assertTrue(e["email_verified"])
        self.assertIn("email_otp", e["linked_providers"])

        m = build_user_auth_summary(self.multi_user)
        self.assertTrue(m["has_google"])
        self.assertTrue(m["has_phone"])
        self.assertTrue(m["has_password"])
        self.assertIn("google", m["linked_providers"])
        self.assertIn("password", m["linked_providers"])

    def test_list_filters_and_no_secrets(self):
        res = self.client.get("/api/v1/admin/users/", {"provider": "google"})
        self.assertEqual(res.status_code, 200)
        ids = {row["id"] for row in res.data["results"]}
        self.assertIn(self.google_user.id, ids)
        self.assertIn(self.multi_user.id, ids)
        self.assertNotIn(self.telegram_user.id, ids)

        row = next(r for r in res.data["results"] if r["id"] == self.google_user.id)
        blob = str(row)
        self.assertNotIn("google-sub-auth-1", blob)
        self.assertNotIn(make_password("x"), blob)
        for forbidden in ("password_hash", "otp_code", "access_token", "google_sub", "refresh_jti"):
            self.assertNotIn(forbidden, row)
        self.assertIn("has_google", row)
        self.assertTrue(row["has_google"])
        self.assertIn("auth", row)
        self.assertNotIn("password", row["auth"])
        self.assertIn("password_configured", row["auth"])

        res_phone = self.client.get("/api/v1/admin/users/", {"provider": "telegram"})
        phone_ids = {row["id"] for row in res_phone.data["results"]}
        self.assertIn(self.telegram_user.id, phone_ids)
        self.assertNotIn(self.google_user.id, phone_ids)

        res_q = self.client.get("/api/v1/admin/users/", {"q": str(self.email_otp_user.id)})
        self.assertEqual(res_q.status_code, 200)
        self.assertTrue(any(r["id"] == self.email_otp_user.id for r in res_q.data["results"]))

    def test_non_admin_denied(self):
        guest = APIClient()
        res = guest.get("/api/v1/admin/users/")
        self.assertIn(res.status_code, (401, 403))

        customer = User.objects.create(
            username="cust@example.com",
            email="cust@example.com",
            role=User.Role.USER,
            password=make_password("x"),
        )
        from rest_framework_simplejwt.tokens import RefreshToken

        token = str(RefreshToken.for_user(customer).access_token)
        guest.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        res2 = guest.get("/api/v1/admin/users/")
        self.assertIn(res2.status_code, (401, 403))

    def test_block_unblock_audit_and_detail(self):
        res = self.client.patch(
            f"/api/v1/admin/users/{self.telegram_user.id}/",
            {"is_active": False},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.telegram_user.refresh_from_db()
        self.assertFalse(self.telegram_user.is_active)
        self.assertTrue(
            AuditLog.objects.filter(
                action="user_block", target_type="user", target_id=str(self.telegram_user.id)
            ).exists()
        )

        detail = self.client.get(f"/api/v1/admin/users/{self.telegram_user.id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data["account_status"], "blocked")
        self.assertTrue(detail.data["has_telegram"])
        self.assertIn("recent_audit", detail.data)
        blob = str(detail.data)
        self.assertNotIn("google_sub", detail.data)
        for forbidden in ("password_hash", "otp_code", "refresh_jti"):
            self.assertNotIn(forbidden, blob)

        res2 = self.client.patch(
            f"/api/v1/admin/users/{self.telegram_user.id}/",
            {"is_active": True},
            format="json",
        )
        self.assertEqual(res2.status_code, 200)
        self.assertTrue(
            AuditLog.objects.filter(
                action="user_unblock", target_type="user", target_id=str(self.telegram_user.id)
            ).exists()
        )

    @patch("accounts.mail_safety.send_sensitive_mail")
    def test_password_reset_action(self, send_mail):
        send_mail.return_value = True
        res = self.client.post(f"/api/v1/admin/users/{self.email_otp_user.id}/password-reset/")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data.get("sent"))
        self.assertNotIn("token", res.data)
        send_mail.assert_called_once()
        self.assertTrue(
            AuditLog.objects.filter(
                action="user_password_reset",
                target_type="user",
                target_id=str(self.email_otp_user.id),
            ).exists()
        )

        # Phone-only synthetic email cannot receive reset.
        res_bad = self.client.post(f"/api/v1/admin/users/{self.telegram_user.id}/password-reset/")
        self.assertEqual(res_bad.status_code, 400)
        self.assertFalse(res_bad.data.get("sent"))
