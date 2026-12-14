"""Safe per-user authentication visibility for admin APIs.

Never includes passwords, hashes, OTP codes, tokens, or raw Google subject IDs.
"""

from __future__ import annotations

from accounts.email_utils import is_internal_email
from accounts.models import User
from control_panel.user_signups import detect_signup_method


def _has_google(user: User) -> bool:
    return bool((user.google_sub or "").strip())


def _has_phone(user: User) -> bool:
    return bool((user.phone or "").strip())


def _has_real_email(user: User) -> bool:
    return bool(user.email) and not is_internal_email(user.email)


def _email_verified(user: User) -> bool:
    return _has_real_email(user) and user.email_verified_at is not None


def _has_password(user: User) -> bool:
    try:
        return bool(user.has_usable_password())
    except Exception:
        return False


def account_status(user: User) -> str:
    """Active / blocked — soft-delete is not a separate User column."""
    return "active" if user.is_active else "blocked"


def linked_providers(user: User) -> list[str]:
    """Providers that can currently authenticate this account (derived)."""
    methods: list[str] = []
    if _has_google(user):
        methods.append("google")
    if _has_phone(user):
        # Production phone OTP delivery is Telegram Gateway (not a stored Telegram user id).
        methods.append("telegram")
        methods.append("phone")
    if _has_real_email(user):
        methods.append("email")
        if _email_verified(user) and not _has_password(user):
            methods.append("email_otp")
    if _has_password(user):
        methods.append("password")
    seen: set[str] = set()
    out: list[str] = []
    for item in methods:
        if item not in seen:
            seen.add(item)
            out.append(item)
    return out


def build_user_auth_summary(user: User) -> dict:
    has_google = _has_google(user)
    has_phone = _has_phone(user)
    has_real_email = _has_real_email(user)
    email_verified = _email_verified(user)
    has_password = _has_password(user)
    return {
        "signup_method": detect_signup_method(user),
        "account_status": account_status(user),
        "has_google": has_google,
        "has_phone": has_phone,
        "has_telegram": has_phone,
        "has_real_email": has_real_email,
        "email_verified": email_verified,
        "has_password": has_password,
        "password_configured": has_password,
        "linked_providers": linked_providers(user),
        "last_login": user.last_login.isoformat() if getattr(user, "last_login", None) else None,
        "date_joined": user.date_joined.isoformat() if user.date_joined else None,
    }


def avatar_url(user: User, request=None) -> str | None:
    if not getattr(user, "avatar", None):
        return None
    try:
        url = user.avatar.url
    except Exception:
        return None
    if request is not None:
        try:
            return request.build_absolute_uri(url)
        except Exception:
            return url
    return url
