"""Official Telegram Gateway API client.

Docs: https://core.telegram.org/gateway/api

Preferred flow (cost control):
1. checkSendAbility → request_id
2. sendVerificationMessage(request_id=...) → free within that request
3. checkVerificationStatus(request_id, code)

Telegram generates the code when `code` is omitted and `code_length` is set.
"""

from __future__ import annotations

import json
import logging
import os
import re
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Any

logger = logging.getLogger(__name__)

API_BASE = "https://gatewayapi.telegram.org"
DEFAULT_CODE_LENGTH = 6
DEFAULT_TTL = 300


class TelegramGatewayError(Exception):
    """Safe, categorized Gateway failure (never includes tokens)."""

    def __init__(self, code: str, message: str, *, http_status: int | None = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.http_status = http_status


@dataclass(frozen=True)
class TelegramSendResult:
    request_id: str
    phone_number: str
    code_length: int


@dataclass(frozen=True)
class TelegramVerifyResult:
    request_id: str
    status: str  # code_valid | code_invalid | code_max_attempts_exceeded | expired | unknown
    phone_number: str | None = None


def _token() -> str:
    return os.environ.get("TELEGRAM_GATEWAY_TOKEN", "").strip()


def telegram_gateway_configured() -> bool:
    return bool(_token())


def telegram_gateway_timeout() -> float:
    raw = os.environ.get("TELEGRAM_GATEWAY_TIMEOUT", "15").strip()
    try:
        return max(3.0, min(60.0, float(raw)))
    except ValueError:
        return 15.0


def telegram_gateway_code_length() -> int:
    raw = os.environ.get("TELEGRAM_GATEWAY_CODE_LENGTH", str(DEFAULT_CODE_LENGTH)).strip()
    try:
        length = int(raw)
    except ValueError:
        return DEFAULT_CODE_LENGTH
    return length if 4 <= length <= 8 else DEFAULT_CODE_LENGTH


def telegram_gateway_ttl() -> int:
    raw = os.environ.get("TELEGRAM_GATEWAY_TTL", str(DEFAULT_TTL)).strip()
    try:
        ttl = int(raw)
    except ValueError:
        return DEFAULT_TTL
    return ttl if 30 <= ttl <= 3600 else DEFAULT_TTL


def normalize_e164_phone(raw: str | None) -> str | None:
    """Strict E.164 (+ and digits). Uzbekistan-focused but accepts valid E.164."""
    value = (raw or "").strip()
    if not value:
        return None
    if value.startswith("+"):
        digits = re.sub(r"\D", "", value)
        if 8 <= len(digits) <= 15:
            return f"+{digits}"
        return None
    digits = re.sub(r"\D", "", value)
    if digits.startswith("998") and len(digits) == 12:
        return f"+{digits}"
    if len(digits) == 9:
        return f"+998{digits}"
    return None


def _map_gateway_error(error: str) -> TelegramGatewayError:
    key = (error or "").strip().upper()
    mapping = {
        "PHONE_NUMBER_INVALID": ("TELEGRAM_INVALID_PHONE", "Telefon raqami Telegram uchun yaroqsiz."),
        "PHONE_NUMBER_NOT_AVAILABLE": (
            "TELEGRAM_DELIVERY_FAILED",
            "Bu raqamga Telegram orqali kod yuborib bo'lmaydi.",
        ),
        "FLOOD_WAIT": ("TELEGRAM_RATE_LIMITED", "Juda ko'p so'rov. Biroz kuting."),
        "TOO_MANY_REQUESTS": ("TELEGRAM_RATE_LIMITED", "Juda ko'p so'rov. Biroz kuting."),
        "BALANCE_TOO_LOW": ("TELEGRAM_BALANCE", "Telegram Gateway balansi yetarli emas."),
        "ACCESS_TOKEN_INVALID": ("TELEGRAM_NOT_AVAILABLE", "Telegram Gateway sozlanmagan."),
        "ACCESS_TOKEN_REQUIRED": ("TELEGRAM_NOT_AVAILABLE", "Telegram Gateway sozlanmagan."),
        "REQUEST_ID_INVALID": ("TELEGRAM_REQUEST_EXPIRED", "Tasdiq so'rovi yaroqsiz yoki muddati tugagan."),
        "CODE_INVALID": ("INVALID_VERIFICATION_CODE", "Kod noto'g'ri."),
        "CODE_EXPIRED": ("TELEGRAM_REQUEST_EXPIRED", "Kod muddati tugagan. Yangi kod so'rang."),
        "CODE_MAX_ATTEMPTS_EXCEEDED": (
            "TOO_MANY_ATTEMPTS",
            "Juda ko'p noto'g'ri urinish. Yangi kod so'rang.",
        ),
    }
    if key in mapping:
        code, message = mapping[key]
        return TelegramGatewayError(code, message)
    return TelegramGatewayError("TELEGRAM_DELIVERY_FAILED", "Telegram orqali kod yuborilmadi.")


def _request(method_name: str, payload: dict[str, Any]) -> dict[str, Any]:
    token = _token()
    if not token:
        raise TelegramGatewayError("TELEGRAM_NOT_AVAILABLE", "Telegram Gateway sozlanmagan.", http_status=503)

    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        f"{API_BASE}/{method_name}",
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
        },
        method="POST",
    )
    timeout = telegram_gateway_timeout()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(err_body)
            detail = str(parsed.get("error") or "")
        except json.JSONDecodeError:
            detail = ""
        logger.warning(
            "telegram_gateway http_error method=%s status=%s error=%s",
            method_name,
            exc.code,
            detail or "http_error",
        )
        mapped = _map_gateway_error(detail)
        mapped.http_status = exc.code
        raise mapped from exc
    except urllib.error.URLError as exc:
        logger.warning("telegram_gateway network method=%s error=%s", method_name, type(exc).__name__)
        raise TelegramGatewayError(
            "TELEGRAM_NOT_AVAILABLE",
            "Telegram Gateway vaqtincha ishlamayapti.",
            http_status=503,
        ) from exc

    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        logger.warning("telegram_gateway bad_json method=%s", method_name)
        raise TelegramGatewayError(
            "TELEGRAM_DELIVERY_FAILED",
            "Telegram Gateway javobi yaroqsiz.",
            http_status=502,
        ) from exc

    if not data.get("ok"):
        detail = str(data.get("error") or "")
        logger.warning("telegram_gateway api_error method=%s error=%s", method_name, detail or "unknown")
        raise _map_gateway_error(detail)

    result = data.get("result")
    if not isinstance(result, dict):
        raise TelegramGatewayError("TELEGRAM_DELIVERY_FAILED", "Telegram Gateway javobi yaroqsiz.")
    return result


def check_send_ability(phone_e164: str) -> str:
    """Return request_id if Gateway can deliver to this number (may incur fee)."""
    phone = normalize_e164_phone(phone_e164)
    if not phone:
        raise TelegramGatewayError("TELEGRAM_INVALID_PHONE", "Telefon raqami Telegram uchun yaroqsiz.")
    result = _request("checkSendAbility", {"phone_number": phone})
    request_id = str(result.get("request_id") or "").strip()
    if not request_id:
        raise TelegramGatewayError("TELEGRAM_DELIVERY_FAILED", "Telegram so'rov identifikatori yo'q.")
    return request_id


def send_verification_message(
    phone_e164: str,
    *,
    request_id: str | None = None,
) -> TelegramSendResult:
    """Ask Telegram to generate and deliver a verification code.

    Pass request_id from check_send_ability to avoid a second charge.
    """
    phone = normalize_e164_phone(phone_e164)
    if not phone:
        raise TelegramGatewayError("TELEGRAM_INVALID_PHONE", "Telefon raqami Telegram uchun yaroqsiz.")

    code_length = telegram_gateway_code_length()
    payload: dict[str, Any] = {
        "phone_number": phone,
        "code_length": code_length,
        "ttl": telegram_gateway_ttl(),
    }
    if request_id:
        payload["request_id"] = request_id.strip()
    sender = os.environ.get("TELEGRAM_GATEWAY_SENDER_USERNAME", "").strip().lstrip("@")
    if sender:
        payload["sender_username"] = sender

    result = _request("sendVerificationMessage", payload)
    rid = str(result.get("request_id") or request_id or "").strip()
    if not rid:
        raise TelegramGatewayError("TELEGRAM_DELIVERY_FAILED", "Telegram so'rov identifikatori yo'q.")

    phone_number = normalize_e164_phone(str(result.get("phone_number") or phone)) or phone
    if phone_number != phone:
        logger.warning(
            "telegram_gateway phone_mismatch expected_suffix=%s got_suffix=%s",
            phone[-4:],
            phone_number[-4:],
        )
        raise TelegramGatewayError("TELEGRAM_DELIVERY_FAILED", "Telegram raqam mos kelmadi.")

    logger.info(
        "telegram_gateway send ok request_id=%s phone_suffix=%s",
        rid[:8],
        phone[-4:],
    )
    return TelegramSendResult(
        request_id=rid,
        phone_number=phone_number,
        code_length=code_length,
    )


def check_verification_status(request_id: str, code: str) -> TelegramVerifyResult:
    """Validate user-entered code against Telegram-managed verification."""
    rid = (request_id or "").strip()
    if not rid:
        raise TelegramGatewayError("TELEGRAM_REQUEST_EXPIRED", "Tasdiq so'rovi topilmadi.")

    submitted = (code or "").strip()
    if not submitted.isdigit() or not (4 <= len(submitted) <= 8):
        raise TelegramGatewayError("INVALID_VERIFICATION_CODE", "Kod noto'g'ri.")

    result = _request(
        "checkVerificationStatus",
        {"request_id": rid, "code": submitted},
    )
    verification = result.get("verification_status") or {}
    status = str(verification.get("status") or "unknown").strip().lower()
    phone_number = normalize_e164_phone(str(result.get("phone_number") or ""))
    logger.info(
        "telegram_gateway verify request_id=%s status=%s",
        rid[:8],
        status,
    )
    return TelegramVerifyResult(request_id=rid, status=status, phone_number=phone_number)


__all__ = [
    "TelegramGatewayError",
    "TelegramSendResult",
    "TelegramVerifyResult",
    "check_send_ability",
    "check_verification_status",
    "normalize_e164_phone",
    "send_verification_message",
    "telegram_gateway_code_length",
    "telegram_gateway_configured",
    "telegram_gateway_timeout",
    "telegram_gateway_ttl",
]
