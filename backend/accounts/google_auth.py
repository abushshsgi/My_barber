"""Google Sign-In — ID token tekshiruv va mijoz akkaunti.

Linking rules (no silent takeover):
- Match by google_sub first (stable identity).
- Auto-link by email only when Google email_verified AND
  existing MySaloon email is already verified (or synthetic phone email).
- Never overwrite a different google_sub on an existing account.
- Never assign privileged roles (always USER).

Replay mitigation:
- Every request re-verifies signature / issuer / audience / expiry.
- Exact JWT presentation is consumed once until natural exp (short TTL).
- If the ID token includes a `nonce` claim, client nonce must match and
  that nonce is also consumed once.
- Residual risk: a stolen unused JWT can still be presented once before exp
  if the attacker has the full token (and matching nonce when present).
  `sub` alone does not prevent replay.
"""

from __future__ import annotations

import hashlib
import hmac
import os
import time
from dataclasses import dataclass

from django.contrib.auth.hashers import make_password
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.utils import timezone

from accounts.email_utils import is_internal_email, normalize_customer_email
from accounts.models import User


class GoogleAuthError(Exception):
    def __init__(self, message: str, status: int = 400, *, code: str = "GOOGLE_AUTH_ERROR"):
        super().__init__(message)
        self.message = message
        self.status = status
        self.code = code


@dataclass(frozen=True)
class GoogleProfile:
    sub: str
    email: str
    email_verified: bool
    full_name: str
    first_name: str
    last_name: str
    nonce: str | None = None


def google_client_ids() -> list[str]:
    raw = os.environ.get("GOOGLE_OAUTH_CLIENT_ID", "").strip()
    if not raw:
        return []
    return [part.strip() for part in raw.split(",") if part.strip()]


def google_web_client_id() -> str:
    """Public Web client for GSI — one ID only (comma-separated env is server-side verify list)."""
    dedicated = os.environ.get("GOOGLE_OAUTH_WEB_CLIENT_ID", "").strip()
    if dedicated:
        return dedicated.split(",")[0].strip()
    ids = google_client_ids()
    if not ids:
        return ""
    for client_id in ids:
        if client_id.endswith(".apps.googleusercontent.com"):
            return client_id
    return ids[0]


def is_google_auth_configured() -> bool:
    return bool(google_client_ids())


def _sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _nonce_matches(token_nonce: str, client_nonce: str) -> bool:
    client = (client_nonce or "").strip()
    if not client:
        return False
    if hmac.compare_digest(token_nonce, client):
        return True
    # Google / RN Universal often put SHA-256(hex) of the raw nonce into the claim.
    return hmac.compare_digest(token_nonce, _sha256_hex(client))


def _consume_once(cache_key: str, ttl_seconds: int) -> None:
    """Fail-closed one-time use. Not an unbounded blacklist — TTL ≤ token lifetime."""
    ttl = max(30, min(int(ttl_seconds), 3600))
    try:
        added = cache.add(cache_key, "1", ttl)
    except Exception as exc:
        raise GoogleAuthError(
            "Kirish vaqtincha ishlamayapti. Qayta urinib ko'ring.",
            503,
            code="GOOGLE_REPLAY_STORE_UNAVAILABLE",
        ) from exc
    if not added:
        raise GoogleAuthError(
            "Google token allaqachon ishlatilgan.",
            401,
            code="GOOGLE_TOKEN_REPLAY",
        )


def consume_google_presentation(id_token: str, exp: object | None) -> None:
    """Prevent re-presentation of the exact verified JWT until it expires."""
    try:
        exp_ts = int(exp) if exp is not None else int(time.time()) + 300
    except (TypeError, ValueError):
        exp_ts = int(time.time()) + 300
    ttl = max(30, exp_ts - int(time.time()))
    _consume_once(f"google_id_token:used:{_sha256_hex(id_token)}", ttl)


def verify_google_id_token(id_token: str, *, client_nonce: str | None = None) -> GoogleProfile:
    client_ids = google_client_ids()
    if not client_ids:
        raise GoogleAuthError("Google kirish sozlanmagan.", 503, code="AUTH_METHOD_DISABLED")

    token = (id_token or "").strip()
    if not token:
        raise GoogleAuthError("Google token kerak.", 400, code="GOOGLE_TOKEN_INVALID")

    try:
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token as google_id_token

        last_error: Exception | None = None
        payload = None
        for client_id in client_ids:
            try:
                payload = google_id_token.verify_oauth2_token(
                    token,
                    google_requests.Request(),
                    client_id,
                )
                break
            except ValueError as exc:
                last_error = exc
                payload = None
        if payload is None:
            raise GoogleAuthError(
                "Google token noto'g'ri yoki muddati tugagan.",
                401,
                code="GOOGLE_TOKEN_INVALID",
            ) from last_error
    except GoogleAuthError:
        raise
    except Exception as exc:
        raise GoogleAuthError("Google token tekshirilmadi.", 502, code="GOOGLE_TOKEN_INVALID") from exc

    iss = str(payload.get("iss") or "").strip()
    if iss not in {"accounts.google.com", "https://accounts.google.com"}:
        raise GoogleAuthError("Google token issuer yaroqsiz.", 401, code="GOOGLE_TOKEN_INVALID")

    sub = str(payload.get("sub") or "").strip()
    email = normalize_customer_email(payload.get("email"))
    email_verified = bool(payload.get("email_verified"))
    if not sub:
        raise GoogleAuthError("Google akkaunt ma'lumoti to'liq emas.", 400, code="GOOGLE_TOKEN_INVALID")
    if not email:
        raise GoogleAuthError("Google email topilmadi.", 400, code="GOOGLE_TOKEN_INVALID")
    if not email_verified:
        raise GoogleAuthError(
            "Google emailingiz tasdiqlanmagan.",
            400,
            code="GOOGLE_EMAIL_UNVERIFIED",
        )

    token_nonce = str(payload.get("nonce") or "").strip() or None
    if token_nonce:
        if not _nonce_matches(token_nonce, client_nonce or ""):
            raise GoogleAuthError(
                "Google nonce mos kelmadi.",
                401,
                code="GOOGLE_NONCE_MISMATCH",
            )
        try:
            exp_ts = int(payload.get("exp") or (time.time() + 300))
        except (TypeError, ValueError):
            exp_ts = int(time.time()) + 300
        _consume_once(f"google_nonce:used:{_sha256_hex(token_nonce)}", max(30, exp_ts - int(time.time())))

    # Always consume the exact JWT bytes — closes replay even when nonce absent (Android original).
    consume_google_presentation(token, payload.get("exp"))

    full_name = str(payload.get("name") or "").strip()
    first_name = str(payload.get("given_name") or "").strip()
    last_name = str(payload.get("family_name") or "").strip()
    if not first_name and full_name:
        parts = full_name.split(None, 1)
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else ""

    return GoogleProfile(
        sub=sub,
        email=email,
        email_verified=email_verified,
        full_name=full_name,
        first_name=first_name,
        last_name=last_name,
        nonce=token_nonce,
    )


def _can_auto_link_by_email(user: User) -> bool:
    """Only link when MySaloon already verified the email, or it is synthetic phone email."""
    if is_internal_email(user.email):
        return True
    return user.email_verified_at is not None


def _apply_google_profile(user: User, profile: GoogleProfile) -> None:
    updates: list[str] = []
    if user.google_sub and user.google_sub != profile.sub:
        raise GoogleAuthError(
            "Bu email boshqa Google akkauntiga bog'langan.",
            409,
            code="GOOGLE_ACCOUNT_ALREADY_LINKED",
        )
    if not user.google_sub:
        user.google_sub = profile.sub
        updates.append("google_sub")
    if is_internal_email(user.email):
        # Synthetic phone email → replace with verified Google email
        conflict = (
            User.objects.filter(email__iexact=profile.email, role=User.Role.USER, is_active=True)
            .exclude(pk=user.pk)
            .exists()
        )
        if conflict:
            raise GoogleAuthError(
                "Bu Google email boshqa akkauntga bog'langan.",
                409,
                code="GOOGLE_ACCOUNT_ALREADY_LINKED",
            )
        user.email = profile.email
        user.username = profile.email
        updates.extend(["email", "username"])
    if profile.email_verified and user.email_verified_at is None:
        user.email_verified_at = timezone.now()
        updates.append("email_verified_at")
    if profile.full_name and not (user.full_name or "").strip():
        user.full_name = profile.full_name
        updates.append("full_name")
    if profile.first_name and not (user.first_name or "").strip():
        user.first_name = profile.first_name
        updates.append("first_name")
    if profile.last_name and not (user.last_name or "").strip():
        user.last_name = profile.last_name
        updates.append("last_name")
    if updates:
        user.save(update_fields=updates)


def get_or_create_user_from_google(profile: GoogleProfile) -> tuple[User, bool]:
    user = User.objects.filter(google_sub=profile.sub, role=User.Role.USER, is_active=True).first()
    if user:
        _apply_google_profile(user, profile)
        return user, False

    # google_sub already claimed by inactive / other role — treat as conflict
    if User.objects.filter(google_sub=profile.sub).exists():
        raise GoogleAuthError(
            "Bu Google akkaunt boshqa foydalanuvchiga bog'langan.",
            409,
            code="GOOGLE_ACCOUNT_ALREADY_LINKED",
        )

    user = User.objects.filter(email__iexact=profile.email, role=User.Role.USER, is_active=True).first()
    if user:
        if user.google_sub and user.google_sub != profile.sub:
            raise GoogleAuthError(
                "Bu email boshqa Google akkauntiga bog'langan.",
                409,
                code="GOOGLE_ACCOUNT_ALREADY_LINKED",
            )
        if not _can_auto_link_by_email(user):
            raise GoogleAuthError(
                "Bu email MySaloon da tasdiqlanmagan. Avval email OTP yoki telefon bilan kiring.",
                409,
                code="GOOGLE_LINK_REQUIRES_VERIFIED_EMAIL",
            )
        _apply_google_profile(user, profile)
        return user, False

    try:
        with transaction.atomic():
            user = User.objects.create(
                email=profile.email,
                username=profile.email,
                google_sub=profile.sub,
                signup_provider=User.SignupProvider.GOOGLE,
                full_name=profile.full_name,
                first_name=profile.first_name,
                last_name=profile.last_name,
                role=User.Role.USER,
                password=make_password(None),
                email_verified_at=timezone.now() if profile.email_verified else None,
            )
            return user, True
    except IntegrityError:
        user = User.objects.filter(google_sub=profile.sub, role=User.Role.USER, is_active=True).first()
        if user:
            _apply_google_profile(user, profile)
            return user, False
        raise GoogleAuthError(
            "Google akkaunt yaratilmadi. Qayta urinib ko'ring.",
            409,
            code="GOOGLE_ACCOUNT_ALREADY_LINKED",
        )
