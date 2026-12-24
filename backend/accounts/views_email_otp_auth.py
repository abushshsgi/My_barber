"""Passwordless email OTP login — send / verify."""

from __future__ import annotations

import logging

from django.contrib.auth.hashers import make_password
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.auth_flags import auth_email_otp_enabled
from accounts.email_utils import is_internal_email
from accounts.models import User
from accounts.providers.email_login_otp import (
    EmailLoginOtpError,
    issue_email_login_otp,
    normalize_login_email,
    verify_email_login_otp,
)
from accounts.throttles import AuthIPThrottle, PhoneSendThrottle, PhoneVerifyThrottle
from accounts.views_phone_auth import _auth_success_body

logger = logging.getLogger(__name__)


def _get_or_create_user_by_email(email: str) -> tuple[User, bool]:
    user = User.objects.filter(email__iexact=email, role=User.Role.USER, is_active=True).first()
    if user:
        updates: list[str] = []
        if user.email_verified_at is None:
            user.email_verified_at = timezone.now()
            updates.append("email_verified_at")
        if updates:
            user.save(update_fields=updates)
        return user, False

    try:
        with transaction.atomic():
            user = User.objects.create(
                email=email,
                username=email,
                signup_provider=User.SignupProvider.EMAIL,
                role=User.Role.USER,
                password=make_password(None),
                email_verified_at=timezone.now(),
            )
            return user, True
    except IntegrityError:
        user = User.objects.filter(email__iexact=email, role=User.Role.USER, is_active=True).first()
        if user:
            return user, False
        raise


class EmailOtpSendView(APIView):
    """POST { email } — 6 xonali email OTP yuborish."""

    permission_classes = [AllowAny]
    throttle_classes = [PhoneSendThrottle, AuthIPThrottle]

    def post(self, request):
        if not auth_email_otp_enabled():
            return Response(
                {
                    "detail": "Email orqali kirish hozircha o'chirilgan.",
                    "error_code": "AUTH_METHOD_DISABLED",
                },
                status=503,
            )

        email = normalize_login_email(request.data.get("email"))
        if not email or is_internal_email(email):
            return Response(
                {"detail": "Email manzili noto'g'ri.", "error_code": "EMAIL_INVALID"},
                status=400,
            )

        try:
            meta = issue_email_login_otp(email)
        except EmailLoginOtpError as exc:
            status = 429 if exc.code == "EMAIL_RATE_LIMITED" else 503
            body: dict = {
                "detail": exc.message,
                "error_code": exc.code,
            }
            if exc.retry_after:
                body["retry_after"] = exc.retry_after
            return Response(body, status=status)

        return Response(
            {
                "detail": "Tasdiq kodi emailga yuborildi.",
                "email": email,
                "delivery": "email",
                "code_length": meta["code_length"],
                "resend_after": meta["resend_after"],
                "next_resend_at": meta["next_resend_at"],
            }
        )


class EmailOtpVerifyView(APIView):
    """POST { email, code } — email OTP bilan kirish."""

    permission_classes = [AllowAny]
    throttle_classes = [PhoneVerifyThrottle, AuthIPThrottle]

    def post(self, request):
        if not auth_email_otp_enabled():
            return Response(
                {
                    "detail": "Email orqali kirish hozircha o'chirilgan.",
                    "error_code": "AUTH_METHOD_DISABLED",
                },
                status=503,
            )

        email = normalize_login_email(request.data.get("email"))
        code = request.data.get("code") or ""
        if not email or is_internal_email(email):
            return Response(
                {"detail": "Email manzili noto'g'ri.", "error_code": "EMAIL_INVALID"},
                status=400,
            )

        ok, detail = verify_email_login_otp(email, code)
        if not ok:
            return Response(
                {
                    "detail": detail,
                    "error_code": "INVALID_VERIFICATION_CODE",
                },
                status=400,
            )

        user, is_new = _get_or_create_user_by_email(email)
        if not user.is_active:
            return Response({"detail": "Akkaunt faol emas."}, status=403)

        if is_new:
            from barbers.customer_invite import apply_signup_invites

            apply_signup_invites(
                new_user=user,
                referral_code=request.data.get("referral_code"),
                barber_invite_code=request.data.get("barber_invite_code"),
            )

        User.objects.filter(pk=user.pk).update(last_login=timezone.now())
        from wallet.services.wallet_service import WalletService

        WalletService.ensure_wallet(user)
        try:
            from analytics.hooks import link_request_visitor

            link_request_visitor(request, user)
        except Exception:
            pass

        return Response(_auth_success_body(user, is_new=is_new, request=request))
