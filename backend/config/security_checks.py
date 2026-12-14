"""Deployment checks. They never print secret values."""

from django.conf import settings
from django.core.checks import Error, Warning, register


@register()
def check_auth_production_config(app_configs, **kwargs):
    if getattr(settings, "MYSALOON_TESTING", False):
        return []
    issues = []
    if not settings.DEBUG and getattr(settings, "OTP_EXPOSE_CODE", False):
        issues.append(
            Error(
                "OTP_EXPOSE_CODE must stay false when DJANGO_DEBUG is false.",
                id="mysaloon.E001",
            )
        )
    if not settings.DEBUG and getattr(settings, "OTP_EXPOSE_ALLOWLIST_ONLY", False):
        issues.append(
            Warning(
                "OTP_EXPOSE_ALLOWLIST_ONLY is on — phone debug_code only for the allowlisted test number.",
                id="mysaloon.W010",
            )
        )
    backend = str(getattr(settings, "EMAIL_BACKEND", ""))
    if not settings.DEBUG and ("console" in backend or "fail_closed" in backend):
        issues.append(
            Error(
                "Production email delivery is not configured. Set RESEND_API_KEY or SMTP.",
                id="mysaloon.E002",
            )
        )
    if not settings.DEBUG and not str(getattr(settings, "SECRET_KEY", "") or "").strip():
        issues.append(Error("DJANGO_SECRET_KEY is empty.", id="mysaloon.E003"))
    try:
        import argon2  # noqa: F401
    except ImportError:
        issues.append(
            Warning(
                "argon2-cffi is not installed. Password hashing falls back to PBKDF2.",
                id="mysaloon.W004",
            )
        )
    if not settings.DEBUG:
        import os

        if not os.environ.get("GOOGLE_OAUTH_CLIENT_ID", "").strip():
            issues.append(
                Warning(
                    "GOOGLE_OAUTH_CLIENT_ID is unset. Google sign-in returns 503.",
                    id="mysaloon.W001",
                )
            )
        from accounts.auth_flags import (
            auth_email_otp_enabled,
            auth_sms_enabled,
            auth_telegram_enabled,
        )
        from accounts.otp_delivery import is_phone_otp_delivery_configured

        if not is_phone_otp_delivery_configured() and not auth_telegram_enabled():
            issues.append(
                Warning(
                    "Phone OTP delivery is not configured (Telegram Gateway / SMS). "
                    "Phone login returns 503 unless OTP_EXPOSE_CODE is enabled for debug.",
                    id="mysaloon.W002",
                )
            )
        if auth_sms_enabled():
            issues.append(
                Warning(
                    "AUTH_SMS_ENABLED=true — Eskiz/OTP.dev SMS can send. "
                    "Set AUTH_SMS_ENABLED=false to keep SMS disabled.",
                    id="mysaloon.W008",
                )
            )
        if not auth_email_otp_enabled():
            issues.append(
                Warning(
                    "AUTH_EMAIL_OTP_ENABLED is unset/false. Email OTP login returns 503.",
                    id="mysaloon.W009",
                )
            )
        if not getattr(settings, "SESSION_COOKIE_SECURE", False):
            issues.append(
                Warning("SESSION_COOKIE_SECURE is false.", id="mysaloon.W003")
            )
    return issues
