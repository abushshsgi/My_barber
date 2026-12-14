"""Telefon + OTP — mijoz ilovasi uchun kirish/ro'yxatdan o'tish."""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets
import time

from django.conf import settings
from django.core.cache import cache

OTP_TTL_SECONDS = 300
OTP_RESEND_COOLDOWN_SECONDS = 60
OTP_MAX_ATTEMPTS = 5
OTP_DAILY_SEND_LIMIT = 10
OTP_VERIFY_LOCK_SECONDS = 300

PASSWORD_MAX_ATTEMPTS = 5
PASSWORD_LOCK_SECONDS = 900

_CODE_KEY = "phone_otp:code:"
_ATTEMPTS_KEY = "phone_otp:attempts:"
_OTP_DEV_ACTIVE_KEY = "phone_otp:otp_dev:active:"
_OTP_DEV_MSG_KEY = "phone_otp:otp_dev:msg:"
_TG_ACTIVE_KEY = "phone_otp:telegram:active:"
_TG_REQ_KEY = "phone_otp:telegram:request_id:"
_TG_CHALLENGE_KEY = "phone_otp:telegram:challenge:"
_TG_BY_REQUEST_KEY = "phone_otp:telegram:by_request:"
_TG_SEND_LOCK_KEY = "phone_otp:telegram:send_lock:"
_TG_VERIFIED_KEY = "phone_otp:telegram:verified:"
_SENT_KEY = "phone_otp:sent:"
_DAILY_SEND_KEY = "phone_otp:daily:"
_VERIFY_LOCK_KEY = "phone_otp:verify_lock:"
_PW_FAIL_KEY = "phone_auth:pw_fail:"
_PW_LOCK_KEY = "phone_auth:pw_lock:"

TG_SEND_LOCK_SECONDS = 45

# Telegram challenge statuses (Redis lifecycle)
TG_STATUS_CREATED = "created"
TG_STATUS_PENDING = "pending"
TG_STATUS_SENT = "sent"
TG_STATUS_VERIFIED = "verified"
TG_STATUS_EXPIRED = "expired"
TG_STATUS_FAILED = "failed"
TG_STATUS_CANCELLED = "cancelled"


def normalize_uz_phone(raw: str | None) -> str | None:
    """9 xonali raqam yoki +998… -> +998XXXXXXXXX."""
    digits = re.sub(r"\D", "", raw or "")
    if digits.startswith("998") and len(digits) == 12:
        digits = digits[3:]
    if len(digits) != 9:
        return None
    return f"+998{digits}"


def phone_to_internal_email(phone: str) -> str:
    return f"{phone.lstrip('+')}@phone.mysaloon.local"


def generate_otp_code() -> str:
    return f"{secrets.randbelow(10000):04d}"


def _otp_pepper() -> bytes:
    return settings.SECRET_KEY.encode()


def hash_otp_code(code: str) -> str:
    return hmac.new(_otp_pepper(), code.encode(), hashlib.sha256).hexdigest()


def phone_to_otp_dev_digits(phone: str) -> str:
    """OTP.dev uchun: faqat raqam, mamlakat kodi bilan (998…)."""
    return re.sub(r"\D", "", phone or "")


def store_otp(phone: str, code: str) -> None:
    clear_otp_dev_session(phone)
    clear_telegram_gateway_session(phone)
    cache.set(f"{_CODE_KEY}{phone}", hash_otp_code(code), OTP_TTL_SECONDS)
    cache.set(f"{_ATTEMPTS_KEY}{phone}", 0, OTP_TTL_SECONDS)


def store_otp_dev_session(phone: str, message_id: str) -> None:
    """OTP.dev yuborilgan — mahalliy kod saqlanmaydi."""
    cache.delete(f"{_CODE_KEY}{phone}")
    clear_telegram_gateway_session(phone)
    cache.set(f"{_OTP_DEV_ACTIVE_KEY}{phone}", "1", OTP_TTL_SECONDS)
    cache.set(f"{_OTP_DEV_MSG_KEY}{phone}", message_id, OTP_TTL_SECONDS)
    cache.set(f"{_ATTEMPTS_KEY}{phone}", 0, OTP_TTL_SECONDS)


def otp_dev_session_active(phone: str) -> bool:
    return bool(cache.get(f"{_OTP_DEV_ACTIVE_KEY}{phone}"))


def get_otp_dev_message_id(phone: str) -> str | None:
    raw = cache.get(f"{_OTP_DEV_MSG_KEY}{phone}")
    return str(raw) if raw else None


def clear_otp_dev_session(phone: str) -> None:
    cache.delete(f"{_OTP_DEV_ACTIVE_KEY}{phone}")
    cache.delete(f"{_OTP_DEV_MSG_KEY}{phone}")


class TelegramChallengeBindError(Exception):
    """request_id already bound to a different phone."""


def acquire_telegram_send_lock(phone: str) -> str | None:
    """Single in-flight Telegram send per phone. Returns lock owner token or None."""
    owner = secrets.token_hex(16)
    try:
        if cache.add(f"{_TG_SEND_LOCK_KEY}{phone}", owner, TG_SEND_LOCK_SECONDS):
            return owner
        return None
    except Exception:
        # Fail closed — do not start a paid Gateway request if Redis is down.
        return None


def release_telegram_send_lock(phone: str, owner: str | None = None) -> None:
    """Release only if caller still owns the lock (TTL recovery otherwise)."""
    key = f"{_TG_SEND_LOCK_KEY}{phone}"
    if not owner:
        return
    try:
        if cache.get(key) == owner:
            cache.delete(key)
    except Exception:
        pass


def _bind_telegram_request_id(phone: str, request_id: str) -> None:
    """Atomically bind request_id → phone. Reject cross-phone reuse."""
    key = f"{_TG_BY_REQUEST_KEY}{request_id}"
    try:
        added = cache.add(key, phone, OTP_TTL_SECONDS)
    except Exception as exc:
        raise TelegramChallengeBindError("Redis unavailable") from exc
    if added:
        return
    bound = cache.get(key)
    if str(bound) == phone:
        cache.set(key, phone, OTP_TTL_SECONDS)
        return
    raise TelegramChallengeBindError("request_id already bound to another phone")


def store_telegram_gateway_session(
    phone: str,
    request_id: str,
    *,
    status: str = TG_STATUS_SENT,
) -> None:
    """Telegram Gateway challenge — request_id bound to phone (ownership)."""
    import json

    cache.delete(f"{_CODE_KEY}{phone}")
    clear_otp_dev_session(phone)
    old_rid = get_telegram_gateway_request_id(phone)
    if old_rid and old_rid != request_id:
        # Only drop reverse index if it still points at this phone
        if cache.get(f"{_TG_BY_REQUEST_KEY}{old_rid}") == phone:
            cache.delete(f"{_TG_BY_REQUEST_KEY}{old_rid}")

    _bind_telegram_request_id(phone, request_id)

    now = int(time.time())
    challenge = {
        "request_id": request_id,
        "phone": phone,
        "status": status,
        "created_at": now,
        "expires_at": now + OTP_TTL_SECONDS,
        "provider": "telegram",
    }
    cache.set(f"{_TG_ACTIVE_KEY}{phone}", "1", OTP_TTL_SECONDS)
    cache.set(f"{_TG_REQ_KEY}{phone}", request_id, OTP_TTL_SECONDS)
    cache.set(f"{_TG_CHALLENGE_KEY}{phone}", json.dumps(challenge), OTP_TTL_SECONDS)
    cache.set(f"{_ATTEMPTS_KEY}{phone}", 0, OTP_TTL_SECONDS)


def telegram_gateway_session_active(phone: str) -> bool:
    """True when a deliverable/verifiable challenge exists (SENT only for verify path)."""
    challenge = get_telegram_gateway_challenge(phone)
    if not challenge:
        return bool(cache.get(f"{_TG_ACTIVE_KEY}{phone}"))
    if challenge.get("status") not in {TG_STATUS_SENT, TG_STATUS_PENDING}:
        return False
    expires_at = int(challenge.get("expires_at") or 0)
    if expires_at and expires_at < int(time.time()):
        return False
    return True


def telegram_gateway_challenge_verifiable(phone: str) -> bool:
    """Verification allowed only after successful send (status=sent)."""
    challenge = get_telegram_gateway_challenge(phone)
    if not challenge:
        return False
    if challenge.get("status") != TG_STATUS_SENT:
        return False
    expires_at = int(challenge.get("expires_at") or 0)
    if expires_at and expires_at < int(time.time()):
        return False
    return True


def get_pending_telegram_request_id(phone: str) -> str | None:
    """Resume an unpaid-second-send after timeout: pending challenge request_id."""
    challenge = get_telegram_gateway_challenge(phone)
    if not challenge:
        return None
    if challenge.get("status") != TG_STATUS_PENDING:
        return None
    expires_at = int(challenge.get("expires_at") or 0)
    if expires_at and expires_at < int(time.time()):
        return None
    rid = str(challenge.get("request_id") or "").strip()
    return rid or None


def get_telegram_gateway_request_id(phone: str) -> str | None:
    raw = cache.get(f"{_TG_REQ_KEY}{phone}")
    return str(raw) if raw else None


def get_telegram_gateway_challenge(phone: str) -> dict | None:
    import json

    raw = cache.get(f"{_TG_CHALLENGE_KEY}{phone}")
    if not raw:
        return None
    try:
        data = json.loads(raw) if isinstance(raw, str) else raw
    except (TypeError, json.JSONDecodeError):
        return None
    return data if isinstance(data, dict) else None


def phone_owns_telegram_request(phone: str, request_id: str) -> bool:
    """Reject verification if request_id belongs to another phone."""
    bound = cache.get(f"{_TG_BY_REQUEST_KEY}{request_id}")
    if bound is None:
        return False
    return str(bound) == phone


def claim_telegram_verification_once(request_id: str) -> bool:
    """Prevent concurrent/replay success for the same Gateway request_id."""
    try:
        return bool(cache.add(f"{_TG_VERIFIED_KEY}{request_id}", "1", OTP_TTL_SECONDS))
    except Exception:
        return False


def mark_telegram_gateway_status(phone: str, status: str) -> None:
    import json

    challenge = get_telegram_gateway_challenge(phone)
    if not challenge:
        return
    challenge["status"] = status
    ttl_left = max(1, int(challenge.get("expires_at") or 0) - int(time.time()))
    cache.set(f"{_TG_CHALLENGE_KEY}{phone}", json.dumps(challenge), ttl_left)


def clear_telegram_gateway_session(phone: str) -> None:
    rid = get_telegram_gateway_request_id(phone)
    cache.delete(f"{_TG_ACTIVE_KEY}{phone}")
    cache.delete(f"{_TG_REQ_KEY}{phone}")
    cache.delete(f"{_TG_CHALLENGE_KEY}{phone}")
    cache.delete(f"{_TG_SEND_LOCK_KEY}{phone}")
    if rid:
        # Keep reverse bind + verified claim until TTL — blocks cross-phone reuse / replay
        pass


def clear_otp_verify_state(phone: str) -> None:
    cache.delete(f"{_CODE_KEY}{phone}")
    cache.delete(f"{_ATTEMPTS_KEY}{phone}")
    cache.delete(f"{_VERIFY_LOCK_KEY}{phone}")
    clear_otp_dev_session(phone)
    clear_telegram_gateway_session(phone)


# Backward-compatible private alias
_clear_otp_verify_state = clear_otp_verify_state


def otp_verify_attempts_exhausted(phone: str) -> bool:
    return int(cache.get(f"{_ATTEMPTS_KEY}{phone}", 0) or 0) >= OTP_MAX_ATTEMPTS


def register_failed_otp_attempt(phone: str) -> tuple[bool, str | None]:
    attempts = int(cache.get(f"{_ATTEMPTS_KEY}{phone}", 0) or 0)
    if attempts >= OTP_MAX_ATTEMPTS:
        cache.delete(f"{_CODE_KEY}{phone}")
        clear_otp_dev_session(phone)
        clear_telegram_gateway_session(phone)
        _lock_otp_verify(phone)
        return False, "Juda ko'p noto'g'ri urinish. Biroz kuting."

    next_attempts = attempts + 1
    cache.set(f"{_ATTEMPTS_KEY}{phone}", next_attempts, OTP_TTL_SECONDS)
    if next_attempts >= OTP_MAX_ATTEMPTS:
        cache.delete(f"{_CODE_KEY}{phone}")
        clear_otp_dev_session(phone)
        clear_telegram_gateway_session(phone)
        _lock_otp_verify(phone)
        return False, "Juda ko'p noto'g'ri urinish. Biroz kuting."
    return False, "Noto'g'ri kod."


_register_failed_otp_attempt = register_failed_otp_attempt


def otp_verify_lock_seconds_remaining(phone: str) -> int:
    expires_at = cache.get(f"{_VERIFY_LOCK_KEY}{phone}")
    if not expires_at:
        return 0
    try:
        remaining = int(float(expires_at) - time.time())
    except (TypeError, ValueError):
        return 0
    return max(0, remaining)


def otp_verify_locked(phone: str) -> bool:
    return otp_verify_lock_seconds_remaining(phone) > 0


def _lock_otp_verify(phone: str) -> None:
    lock_until = time.time() + OTP_VERIFY_LOCK_SECONDS
    cache.set(f"{_VERIFY_LOCK_KEY}{phone}", lock_until, OTP_VERIFY_LOCK_SECONDS)


def verify_otp(phone: str, code: str) -> tuple[bool, str | None]:
    if otp_verify_locked(phone):
        return False, "Juda ko'p noto'g'ri urinish. Biroz kuting."

    stored = cache.get(f"{_CODE_KEY}{phone}")
    if not stored:
        return False, "Kod muddati tugagan yoki yuborilmagan. Yangi kod so'rang."

    attempts = int(cache.get(f"{_ATTEMPTS_KEY}{phone}", 0) or 0)
    if attempts >= OTP_MAX_ATTEMPTS:
        cache.delete(f"{_CODE_KEY}{phone}")
        _lock_otp_verify(phone)
        return False, "Juda ko'p noto'g'ri urinish. Biroz kuting."

    submitted = (code or "").strip()
    if not hmac.compare_digest(stored, hash_otp_code(submitted)):
        return _register_failed_otp_attempt(phone)

    _clear_otp_verify_state(phone)
    return True, None


def resend_seconds_remaining(phone: str) -> int:
    expires_at = cache.get(f"{_SENT_KEY}{phone}")
    if not expires_at:
        return 0
    try:
        remaining = int(float(expires_at) - time.time())
    except (TypeError, ValueError):
        return 0
    return max(0, remaining)


def resend_blocked(phone: str) -> bool:
    return resend_seconds_remaining(phone) > 0


def mark_otp_sent(phone: str) -> None:
    expires_at = time.time() + OTP_RESEND_COOLDOWN_SECONDS
    cache.set(f"{_SENT_KEY}{phone}", expires_at, OTP_RESEND_COOLDOWN_SECONDS)


def release_resend_cooldown(phone: str) -> None:
    cache.delete(f"{_SENT_KEY}{phone}")


def reserve_resend_cooldown(phone: str) -> tuple[bool, int]:
    """60 soniya oralig'ida faqat bitta muvaffaqiyatli band — parallel so'rovlarni ushlab qoladi."""
    try:
        if resend_blocked(phone):
            return False, resend_seconds_remaining(phone) or OTP_RESEND_COOLDOWN_SECONDS
        expires_at = time.time() + OTP_RESEND_COOLDOWN_SECONDS
        added = cache.add(f"{_SENT_KEY}{phone}", expires_at, OTP_RESEND_COOLDOWN_SECONDS)
        if not added:
            return False, resend_seconds_remaining(phone) or OTP_RESEND_COOLDOWN_SECONDS
        return True, 0
    except Exception:
        # Fail closed — never start paid OTP delivery without rate-limit state.
        return False, OTP_RESEND_COOLDOWN_SECONDS


def next_resend_at_unix(phone: str) -> int | None:
    remaining = resend_seconds_remaining(phone)
    if remaining <= 0:
        return None
    return int(time.time()) + remaining


def daily_send_count(phone: str) -> int:
    return int(cache.get(f"{_DAILY_SEND_KEY}{phone}", 0) or 0)


def daily_send_blocked(phone: str) -> bool:
    return daily_send_count(phone) >= OTP_DAILY_SEND_LIMIT


def daily_send_retry_after(phone: str) -> int:
    key = f"{_DAILY_SEND_KEY}{phone}"
    ttl = getattr(cache, "ttl", None)
    if callable(ttl):
        remaining = ttl(key)
        if remaining is not None and remaining > 0:
            return int(remaining)
    return 3600


def consume_daily_send_quota(phone: str) -> tuple[bool, int]:
    """24 soatlik limit — atomik `incr`."""
    key = f"{_DAILY_SEND_KEY}{phone}"
    try:
        count = cache.incr(key)
    except ValueError:
        if cache.add(key, 1, 86400):
            count = 1
        else:
            try:
                count = cache.incr(key)
            except ValueError:
                return False, daily_send_retry_after(phone)
    if count > OTP_DAILY_SEND_LIMIT:
        return False, daily_send_retry_after(phone)
    return True, 0


def increment_daily_send(phone: str) -> int:
    key = f"{_DAILY_SEND_KEY}{phone}"
    try:
        return cache.incr(key)
    except ValueError:
        cache.add(key, 1, 86400)
        return 1


def otp_send_gate_retry_after(phone: str) -> int:
    """Qayta yuborishdan oldin kutish (sekund) — eng uzoq faol cheklov."""
    parts = [
        resend_seconds_remaining(phone),
        daily_send_retry_after(phone) if daily_send_blocked(phone) else 0,
    ]
    return max(parts) if any(parts) else 0


def password_lock_seconds_remaining(phone: str) -> int:
    expires_at = cache.get(f"{_PW_LOCK_KEY}{phone}")
    if not expires_at:
        return 0
    try:
        remaining = int(float(expires_at) - time.time())
    except (TypeError, ValueError):
        return 0
    return max(0, remaining)


def password_login_locked(phone: str) -> bool:
    return password_lock_seconds_remaining(phone) > 0


def record_password_failure(phone: str) -> int:
    fail_key = f"{_PW_FAIL_KEY}{phone}"
    fails = int(cache.get(fail_key, 0) or 0) + 1
    cache.set(fail_key, fails, PASSWORD_LOCK_SECONDS)
    if fails >= PASSWORD_MAX_ATTEMPTS:
        lock_until = time.time() + PASSWORD_LOCK_SECONDS
        cache.set(f"{_PW_LOCK_KEY}{phone}", lock_until, PASSWORD_LOCK_SECONDS)
        cache.delete(fail_key)
        return password_lock_seconds_remaining(phone) or PASSWORD_LOCK_SECONDS
    return 0


def clear_password_failures(phone: str) -> None:
    cache.delete(f"{_PW_FAIL_KEY}{phone}")
    cache.delete(f"{_PW_LOCK_KEY}{phone}")
