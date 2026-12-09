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
            Error(
                "argon2-cffi is not installed. Password hashing would fall back.",
                id="mysaloon.E004",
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
        if not os.environ.get("SMS_PROVIDER", "").strip():
            issues.append(
                Warning(
                    "SMS_PROVIDER is unset. Phone login OTP returns 503.",
                    id="mysaloon.W002",
                )
            )
        if not getattr(settings, "SESSION_COOKIE_SECURE", False):
            issues.append(
                Warning("SESSION_COOKIE_SECURE is false.", id="mysaloon.W003")
            )
    return issues
