"""Customer auth provider feature flags.

A provider is available only when:
1. Explicitly enabled via AUTH_*_ENABLED=true
2. Required credentials/config are present

Credentials alone never activate a provider.
SMS (Eskiz / OTP.dev) stays off unless AUTH_SMS_ENABLED=true.
"""

from __future__ import annotations

import os


def _env_bool(name: str, default: bool = False) -> bool:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


def auth_sms_enabled() -> bool:
    """Eskiz / OTP.dev SMS delivery. Default off."""
    return _env_bool("AUTH_SMS_ENABLED", default=False)


def auth_telegram_enabled() -> bool:
    """Telegram Gateway — requires AUTH_TELEGRAM_ENABLED=true and token."""
    if not _env_bool("AUTH_TELEGRAM_ENABLED", default=False):
        return False
    return bool(os.environ.get("TELEGRAM_GATEWAY_TOKEN", "").strip())


def auth_email_otp_enabled() -> bool:
    """Passwordless email OTP — explicit flag only."""
    return _env_bool("AUTH_EMAIL_OTP_ENABLED", default=False) or _env_bool(
        "AUTH_EMAIL_ENABLED", default=False
    )


def auth_google_enabled() -> bool:
    """Google Sign-In — requires AUTH_GOOGLE_ENABLED=true and client IDs."""
    if not _env_bool("AUTH_GOOGLE_ENABLED", default=False):
        return False
    from accounts.google_auth import is_google_auth_configured

    return is_google_auth_configured()


def auth_methods_status() -> dict[str, bool]:
    """Safe capability metadata for clients (no secrets)."""
    from accounts.mail_safety import email_delivery_configured
    from accounts.otp_delivery import is_phone_otp_delivery_configured, uses_telegram_gateway
    from accounts.sms_otp import is_sms_provider_configured, otp_delivery_channel

    telegram = auth_telegram_enabled() and uses_telegram_gateway()
    email = auth_email_otp_enabled() and email_delivery_configured()
    google = auth_google_enabled()
    # SMS means Eskiz/OTP.dev SMS only — never Telegram Gateway.
    sms = (
        auth_sms_enabled()
        and is_sms_provider_configured()
        and otp_delivery_channel() == "sms"
    )
    return {
        "telegram": telegram,
        "email_otp": email,
        "google": google,
        "sms": sms,
        "phone_otp": is_phone_otp_delivery_configured(),
    }


__all__ = [
    "auth_email_otp_enabled",
    "auth_google_enabled",
    "auth_methods_status",
    "auth_sms_enabled",
    "auth_telegram_enabled",
]
