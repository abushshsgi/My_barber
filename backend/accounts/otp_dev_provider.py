"""OTP.dev SMS provider adapter — https://otp.dev/en/docs/"""

from __future__ import annotations

import json
import logging
import os
from datetime import datetime, timezone
import urllib.error
import urllib.parse
import urllib.request

from accounts.phone_auth import (
    _register_failed_otp_attempt,
    get_otp_dev_message_id,
    otp_dev_session_active,
    otp_verify_attempts_exhausted,
    otp_verify_locked,
    phone_to_otp_dev_digits,
    store_otp_dev_session,
    _clear_otp_verify_state,
)

logger = logging.getLogger(__name__)

OTP_DEV_API_BASE = "https://api.otp.dev/v1"
OTP_DEV_USER_AGENT = "MySaloon-OTP/1.0"


def otp_dev_code_length() -> int:
    raw = os.environ.get("OTP_DEV_CODE_LENGTH", "6").strip()
    try:
        length = int(raw)
    except ValueError:
        length = 6
    return min(8, max(4, length))


class OtpDevDeliveryError(RuntimeError):
    """Tashqi OTP.dev chaqiruvi muvaffaqiyatsiz (tarmoq yoki API)."""


def is_otp_dev_configured() -> bool:
    return bool(
        os.environ.get("OTP_DEV_API_KEY", "").strip()
        and os.environ.get("OTP_DEV_SENDER", "").strip()
        and os.environ.get("OTP_DEV_TEMPLATE_ID", "").strip()
    )


def otp_dev_enabled() -> bool:
    return os.environ.get("OTP_DEV_ENABLED", "").lower() in ("1", "true", "yes")


def uses_otp_dev() -> bool:
    provider = os.environ.get("OTP_PROVIDER", "").strip().lower()
    return provider == "otp_dev" and otp_dev_enabled() and is_otp_dev_configured()


def _api_key() -> str:
    key = os.environ.get("OTP_DEV_API_KEY", "").strip()
    if not key:
        raise OtpDevDeliveryError("OTP_DEV_API_KEY kerak.")
    return key


def _request_json(
    method: str,
    path: str,
    *,
    body: dict | None = None,
    query: dict[str, str] | None = None,
    timeout: float = 20,
) -> dict:
    url = f"{OTP_DEV_API_BASE}{path}"
    if query:
        url = f"{url}?{urllib.parse.urlencode(query)}"

    data = None
    headers = {
        "X-OTP-Key": _api_key(),
        "Accept": "application/json",
        "User-Agent": OTP_DEV_USER_AGENT,
    }
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        headers["Content-Type"] = "application/json"

    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(err_body)
            err0 = (parsed.get("errors") or [{}])[0]
            code = err0.get("code") or exc.code
            message = err0.get("message") or "OTP.dev xato"
        except (json.JSONDecodeError, IndexError, TypeError):
            code = exc.code
            message = err_body or str(exc)
        logger.warning("OTP.dev HTTP %s code=%s path=%s", exc.code, code, path)
        raise OtpDevDeliveryError(f"OTP.dev HTTP {exc.code}: {message}") from exc
    except urllib.error.URLError as exc:
        logger.warning("OTP.dev network error path=%s err=%s", path, type(exc).__name__)
        raise OtpDevDeliveryError("OTP.dev tarmoq xatosi") from exc

    if not raw.strip():
        return {}
    try:
        return json.loads(raw)
    except json.JSONDecodeError as exc:
        raise OtpDevDeliveryError("OTP.dev javobi JSON emas") from exc


def send_otp_dev_verification(phone_e164: str) -> str:
    """OTP.dev orqali SMS yuborish; message_id qaytaradi."""
    phone_digits = phone_to_otp_dev_digits(phone_e164)
    if not phone_digits.startswith("998") or len(phone_digits) != 12:
        raise OtpDevDeliveryError("Telefon formati OTP.dev uchun noto'g'ri.")

    payload = {
        "data": {
            "channel": "sms",
            "sender": os.environ.get("OTP_DEV_SENDER", "").strip(),
            "phone": phone_digits,
            "template": os.environ.get("OTP_DEV_TEMPLATE_ID", "").strip(),
            "code_length": otp_dev_code_length(),
        }
    }
    body = _request_json("POST", "/verifications", body=payload)
    message_id = str(body.get("message_id") or "").strip()
    if not message_id:
        raise OtpDevDeliveryError("OTP.dev message_id qaytarmadi.")
    response_phone = phone_to_otp_dev_digits(str(body.get("phone") or phone_digits))
    if response_phone != phone_digits:
        raise OtpDevDeliveryError("OTP.dev javobidagi telefon mos kelmadi.")

    store_otp_dev_session(phone_e164, message_id)
    logger.info("OTP.dev verification started phone=%s", phone_e164)
    return message_id


def _parse_utc_timestamp(raw: object) -> datetime | None:
    if not raw or not isinstance(raw, str):
        return None
    text = raw.strip().replace("Z", "+00:00")
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _verification_record_for_session(
    records: list[dict],
    *,
    phone_digits: str,
    expected_message_id: str,
) -> dict | None:
    for row in records:
        if not isinstance(row, dict):
            continue
        row_phone = phone_to_otp_dev_digits(str(row.get("phone") or ""))
        row_msg = str(row.get("message_id") or "").strip()
        if row_phone == phone_digits and row_msg == expected_message_id:
            return row
    return None


def verify_otp_dev(phone_e164: str, code: str) -> tuple[bool, str | None]:
    """OTP.dev GET /verifications — bo'sh data[] = noto'g'ri kod."""
    if otp_verify_locked(phone_e164):
        return False, "Juda ko'p noto'g'ri urinish. Biroz kuting."

    if not otp_dev_session_active(phone_e164):
        return False, "Kod muddati tugagan yoki yuborilmagan. Yangi kod so'rang."

    expected_message_id = get_otp_dev_message_id(phone_e164)
    if not expected_message_id:
        return False, "Kod muddati tugagan yoki yuborilmagan. Yangi kod so'rang."

    if otp_verify_attempts_exhausted(phone_e164):
        return False, "Juda ko'p noto'g'ri urinish. Biroz kuting."

    phone_digits = phone_to_otp_dev_digits(phone_e164)
    submitted = (code or "").strip()
    if not submitted.isdigit():
        return _register_failed_otp_attempt(phone_e164)

    try:
        body = _request_json(
            "GET",
            "/verifications",
            query={"code": submitted, "phone": phone_digits},
            timeout=15,
        )
    except OtpDevDeliveryError:
        return False, "Tasdiqlash vaqtincha ishlamayapti. Qayta urinib ko'ring."

    records = body.get("data")
    if not isinstance(records, list) or not records:
        return _register_failed_otp_attempt(phone_e164)

    matched = _verification_record_for_session(
        records,
        phone_digits=phone_digits,
        expected_message_id=expected_message_id,
    )
    if not matched:
        return _register_failed_otp_attempt(phone_e164)

    expires = _parse_utc_timestamp(matched.get("expire_date"))
    if expires is not None and expires <= datetime.now(timezone.utc):
        return False, "Kod muddati tugagan yoki yuborilmagan. Yangi kod so'rang."

    _clear_otp_verify_state(phone_e164)
    return True, None