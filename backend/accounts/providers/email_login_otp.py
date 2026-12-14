"""Passwordless email OTP login (hashed codes in cache)."""

from __future__ import annotations

import hashlib
import hmac
import logging
import secrets
import time

from django.conf import settings
from django.core.cache import cache
from django.template.loader import render_to_string

from accounts.email_utils import normalize_customer_email
from accounts.mail_safety import email_delivery_configured, send_sensitive_mail

logger = logging.getLogger(__name__)

OTP_TTL_SECONDS = 300
OTP_RESEND_COOLDOWN_SECONDS = 60
OTP_MAX_ATTEMPTS = 5
OTP_DAILY_SEND_LIMIT = 10

_CODE_KEY = "email_login_otp:code:"
_ATTEMPTS_KEY = "email_login_otp:attempts:"
_SENT_KEY = "email_login_otp:sent:"
_DAILY_KEY = "email_login_otp:daily:"
_VERIFY_LOCK_KEY = "email_login_otp:verify_lock:"
VERIFY_LOCK_SECONDS = 300


class EmailLoginOtpError(Exception):
    def __init__(self, code: str, message: str, *, retry_after: int | None = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.retry_after = retry_after


def _pepper() -> bytes:
    return settings.SECRET_KEY.encode()


def _hash_code(code: str) -> str:
    return hmac.new(_pepper(), code.encode(), hashlib.sha256).hexdigest()


def generate_email_login_otp() -> str:
    return f"{secrets.randbelow(1000000):06d}"


def normalize_login_email(raw: str | None) -> str | None:
    email = normalize_customer_email(raw)
    return email or None


def _resend_remaining(email: str) -> int:
    expires_at = cache.get(f"{_SENT_KEY}{email}")
    if not expires_at:
        return 0
    try:
        remaining = int(float(expires_at) - time.time())
    except (TypeError, ValueError):
        return 0
    return max(0, remaining)


def reserve_email_resend(email: str) -> tuple[bool, int]:
    try:
        remaining = _resend_remaining(email)
        if remaining > 0:
            return False, remaining
        expires_at = time.time() + OTP_RESEND_COOLDOWN_SECONDS
        added = cache.add(f"{_SENT_KEY}{email}", expires_at, OTP_RESEND_COOLDOWN_SECONDS)
        if not added:
            return False, _resend_remaining(email) or OTP_RESEND_COOLDOWN_SECONDS
        return True, 0
    except Exception:
        # Fail closed — never send email OTP without rate-limit state.
        return False, OTP_RESEND_COOLDOWN_SECONDS


def release_email_resend(email: str) -> None:
    cache.delete(f"{_SENT_KEY}{email}")


def next_email_resend_at(email: str) -> int | None:
    remaining = _resend_remaining(email)
    if remaining <= 0:
        return None
    return int(time.time()) + remaining


def consume_email_daily_quota(email: str) -> tuple[bool, int]:
    key = f"{_DAILY_KEY}{email}"
    try:
        try:
            count = cache.incr(key)
        except ValueError:
            if cache.add(key, 1, 86400):
                count = 1
            else:
                try:
                    count = cache.incr(key)
                except ValueError:
                    return False, 3600
        if count > OTP_DAILY_SEND_LIMIT:
            return False, 3600
        return True, 0
    except Exception:
        # Fail closed — Redis down must not allow unbounded sends.
        return False, OTP_RESEND_COOLDOWN_SECONDS


def store_email_login_otp(email: str, code: str) -> None:
    try:
        cache.set(f"{_CODE_KEY}{email}", _hash_code(code), OTP_TTL_SECONDS)
        cache.set(f"{_ATTEMPTS_KEY}{email}", 0, OTP_TTL_SECONDS)
    except Exception as exc:
        raise EmailLoginOtpError(
            "EMAIL_DELIVERY_FAILED",
            "Email vaqtincha ishlamayapti. Qayta urinib ko'ring.",
        ) from exc


def _verify_locked(email: str) -> bool:
    expires_at = cache.get(f"{_VERIFY_LOCK_KEY}{email}")
    if not expires_at:
        return False
    try:
        return float(expires_at) > time.time()
    except (TypeError, ValueError):
        return False


def _lock_verify(email: str) -> None:
    cache.set(
        f"{_VERIFY_LOCK_KEY}{email}",
        time.time() + VERIFY_LOCK_SECONDS,
        VERIFY_LOCK_SECONDS,
    )


def clear_email_login_otp(email: str) -> None:
    cache.delete(f"{_CODE_KEY}{email}")
    cache.delete(f"{_ATTEMPTS_KEY}{email}")
    cache.delete(f"{_VERIFY_LOCK_KEY}{email}")


def verify_email_login_otp(email: str, code: str) -> tuple[bool, str]:
    try:
        if _verify_locked(email):
            return False, "Juda ko'p noto'g'ri urinish. Biroz kuting."

        submitted = (code or "").strip()
        if len(submitted) != 6 or not submitted.isdigit():
            return False, "6 raqamli kodni kiriting."

        digest = cache.get(f"{_CODE_KEY}{email}")
        if not digest:
            return False, "Kod muddati tugagan. Yangi kod so'rang."

        attempts = int(cache.get(f"{_ATTEMPTS_KEY}{email}") or 0)
        if attempts >= OTP_MAX_ATTEMPTS:
            clear_email_login_otp(email)
            _lock_verify(email)
            return False, "Juda ko'p noto'g'ri urinish. Yangi kod so'rang."

        expected = _hash_code(submitted)
        if not hmac.compare_digest(str(digest), expected):
            next_attempts = attempts + 1
            cache.set(f"{_ATTEMPTS_KEY}{email}", next_attempts, OTP_TTL_SECONDS)
            if next_attempts >= OTP_MAX_ATTEMPTS:
                clear_email_login_otp(email)
                _lock_verify(email)
                return False, "Juda ko'p noto'g'ri urinish. Yangi kod so'rang."
            return False, "Kod noto'g'ri."

        clear_email_login_otp(email)
        return True, ""
    except Exception:
        # Fail closed — never accept OTP when Redis cannot be trusted.
        return False, "Tekshiruv vaqtincha ishlamayapti. Qayta urinib ko'ring."


def _support_email() -> str:
    return (
        getattr(settings, "SUPPORT_EMAIL", None)
        or getattr(settings, "DEFAULT_FROM_EMAIL", None)
        or "support@mysaloon.uz"
    )


def send_email_login_otp_message(email: str, code: str) -> None:
    if not email_delivery_configured():
        raise EmailLoginOtpError("EMAIL_DELIVERY_FAILED", "Email xizmati sozlanmagan.")

    minutes = OTP_TTL_SECONDS // 60
    context = {
        "code": code,
        "expires_minutes": minutes,
        "support_email": _support_email(),
        "brand": "MySaloon",
    }
    try:
        html_body = render_to_string("accounts/email_login_otp.html", context)
    except Exception:
        html_body = ""

    subject = "Your MySaloon verification code"
    text_body = (
        f"Your MySaloon verification code is {code}.\n\n"
        f"This code expires in {minutes} minutes.\n"
        "If you did not request this code, ignore this email.\n"
        f"Support: {_support_email()}"
    )
    # Single send path — never HTML-then-text (would duplicate the OTP email).
    if html_body:
        try:
            from django.core.mail import EmailMultiAlternatives

            msg = EmailMultiAlternatives(
                subject,
                text_body,
                settings.DEFAULT_FROM_EMAIL,
                [email],
            )
            msg.attach_alternative(html_body, "text/html")
            msg.send(fail_silently=False)
            logger.info("email_login_otp sent to=%s", email.split("@")[-1])
            return
        except Exception as exc:
            logger.error("email_login_otp html_failed error=%s", type(exc).__name__)
            raise EmailLoginOtpError("EMAIL_DELIVERY_FAILED", "Email yuborilmadi.") from exc

    if not send_sensitive_mail(subject, text_body, email):
        raise EmailLoginOtpError("EMAIL_DELIVERY_FAILED", "Email yuborilmadi.")


def issue_email_login_otp(email: str) -> dict[str, int | None]:
    """Create hashed OTP, send email, return resend metadata. Never returns the code."""
    allowed, retry_after = reserve_email_resend(email)
    if not allowed:
        raise EmailLoginOtpError(
            "EMAIL_RATE_LIMITED",
            "Yangi kod uchun biroz kuting.",
            retry_after=retry_after,
        )

    quota_ok, quota_retry = consume_email_daily_quota(email)
    if not quota_ok:
        release_email_resend(email)
        raise EmailLoginOtpError(
            "EMAIL_RATE_LIMITED",
            "Bugun juda ko'p kod so'raldi.",
            retry_after=quota_retry,
        )

    code = generate_email_login_otp()
    try:
        # Deliver first — only persist hash if the provider accepted the message.
        # Avoids challenges that look delivered when SMTP/Resend failed.
        send_email_login_otp_message(email, code)
        store_email_login_otp(email, code)
    except EmailLoginOtpError:
        release_email_resend(email)
        clear_email_login_otp(email)
        raise
    except Exception as exc:
        release_email_resend(email)
        clear_email_login_otp(email)
        logger.error("email_login_otp issue_failed error=%s", type(exc).__name__)
        raise EmailLoginOtpError("EMAIL_DELIVERY_FAILED", "Email yuborilmadi.") from exc

    return {
        "resend_after": _resend_remaining(email) or OTP_RESEND_COOLDOWN_SECONDS,
        "next_resend_at": next_email_resend_at(email),
        "code_length": 6,
    }
