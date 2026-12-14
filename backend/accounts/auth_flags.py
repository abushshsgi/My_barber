"""Customer auth provider feature flags.

SMS (Eskiz / OTP.dev) is disabled unless AUTH_SMS_ENABLED is explicitly true.
Telegram / email OTP / Google are gated separately.
"""

from __future__ import annotations

import os


def _env_bool(name: str, default: bool = False) -> bool:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


def auth_sms_enabled() -> bool:
    """Eskiz / OTP.dev SMS delivery. Default off — keep provider code dormant."""
    return _env_bool("AUTH_SMS_ENABLED", default=False)


def auth_telegram_enabled() -> bool:
    """Telegram Gateway phone OTP. Honours AUTH_TELEGRAM_ENABLED when set."""
    raw = os.environ.get("AUTH_TELEGRAM_ENABLED")
    if raw is not None and raw.strip() != "":
        return _env_bool("AUTH_TELEGRAM_ENABLED", default=False)
    # Backward compatible: SMS_PROVIDER=telegram + token
    provider = os.environ.get("SMS_PROVIDER", "").strip().lower()
    token = os.environ.get("TELEGRAM_GATEWAY_TOKEN", "").strip()
    return provider in ("telegram", "telegram_gateway") and bool(token)


def auth_email_otp_enabled() -> bool:
    """Passwordless email OTP login. Default off until configured."""
    if not _env_bool("AUTH_EMAIL_OTP_ENABLED", default=False) and not _env_bool(
        "AUTH_EMAIL_ENABLED", default=False
    ):
        return False
    return True


def auth_google_enabled() -> bool:
    """Google Sign-In. If AUTH_GOOGLE_ENABLED unset, allow when client IDs exist."""
    raw = os.environ.get("AUTH_GOOGLE_ENABLED")
    if raw is not None and raw.strip() != "":
        return _env_bool("AUTH_GOOGLE_ENABLED", default=False)
    from accounts.google_auth import is_google_auth_configured

    return is_google_auth_configured()


__all__ = [
    "auth_email_otp_enabled",
    "auth_google_enabled",
    "auth_sms_enabled",
    "auth_telegram_enabled",
]
