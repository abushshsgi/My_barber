"""Telefon OTP yuborish/tasdiqlash — Telegram Gateway, (disabled) SMS, yoki local app."""

from __future__ import annotations

from accounts.auth_flags import auth_sms_enabled, auth_telegram_enabled
from accounts.otp_dev_provider import (
    OtpDevDeliveryError,
    is_otp_dev_configured,
    otp_dev_code_length,
    otp_dev_enabled,
    send_otp_dev_verification,
    uses_otp_dev as _uses_otp_dev_raw,
    verify_otp_dev,
)
from accounts.phone_auth import (
    clear_otp_verify_state,
    get_telegram_gateway_request_id,
    otp_dev_session_active,
    otp_verify_locked,
    register_failed_otp_attempt,
    store_otp,
    store_telegram_gateway_session,
    telegram_gateway_session_active,
    verify_otp,
)
from accounts.providers.telegram_gateway import (
    TelegramGatewayError,
    check_verification_status,
    send_verification_message,
    telegram_gateway_code_length,
    telegram_gateway_configured,
)
from accounts.sms_otp import (
    DeliveryChannel,
    is_sms_provider_configured,
    otp_delivery_channel as sms_delivery_channel,
    send_login_otp,
)


def uses_otp_dev() -> bool:
    """OTP.dev SMS — only when AUTH_SMS_ENABLED is explicitly on."""
    if not auth_sms_enabled():
        return False
    return _uses_otp_dev_raw()


def uses_telegram_gateway() -> bool:
    return auth_telegram_enabled() and telegram_gateway_configured()


def phone_login_otp_code_length() -> int:
    if uses_telegram_gateway():
        return telegram_gateway_code_length()
    if uses_otp_dev():
        return otp_dev_code_length()
    return 4


def is_phone_otp_delivery_configured() -> bool:
    if uses_telegram_gateway():
        return True
    if uses_otp_dev():
        return True
    if auth_sms_enabled() and is_sms_provider_configured():
        # Eskiz / other SMS only when SMS flag is on; telegram channel handled above
        channel = sms_delivery_channel()
        return channel == "sms"
    return False


def otp_delivery_channel() -> DeliveryChannel:
    if uses_telegram_gateway():
        return "telegram"
    if uses_otp_dev():
        return "sms"
    if auth_sms_enabled() and is_sms_provider_configured():
        channel = sms_delivery_channel()
        if channel == "telegram":
            # Legacy SMS_PROVIDER=telegram path without AUTH_TELEGRAM — still telegram
            return "telegram"
        return channel
    return "app"


def send_phone_login_otp(phone: str, *, code: str | None = None) -> None:
    """Telegram Gateway: Telegram generates the code (no local code).

    OTP.dev / local SMS: provider-specific. Never falls back Telegram → SMS.
    """
    if uses_telegram_gateway():
        result = send_verification_message(phone)
        store_telegram_gateway_session(phone, result.request_id)
        return

    if uses_otp_dev():
        send_otp_dev_verification(phone)
        return

    if not auth_sms_enabled():
        # Local/app debug path only — caller may still store a code for OTP_EXPOSE
        if code is None:
            raise ValueError("Mahalliy OTP uchun code kerak.")
        store_otp(phone, code)
        return

    if code is None:
        raise ValueError("Mahalliy OTP uchun code kerak.")
    store_otp(phone, code)
    send_login_otp(phone, code)


def _verify_telegram_otp(phone: str, code: str) -> tuple[bool, str | None]:
    if otp_verify_locked(phone):
        return False, "Juda ko'p noto'g'ri urinish. Biroz kuting."

    request_id = get_telegram_gateway_request_id(phone)
    if not request_id or not telegram_gateway_session_active(phone):
        return False, "Kod muddati tugagan yoki yuborilmagan. Yangi kod so'rang."

    try:
        result = check_verification_status(request_id, code)
    except TelegramGatewayError as exc:
        if exc.code in ("INVALID_VERIFICATION_CODE",):
            return register_failed_otp_attempt(phone)
        if exc.code == "TOO_MANY_ATTEMPTS":
            clear_otp_verify_state(phone)
            return False, exc.message
        if exc.code == "TELEGRAM_REQUEST_EXPIRED":
            clear_otp_verify_state(phone)
            return False, exc.message
        return False, exc.message

    status = result.status
    if status == "code_valid":
        clear_otp_verify_state(phone)
        return True, None
    if status == "code_invalid":
        return register_failed_otp_attempt(phone)
    if status == "code_max_attempts_exceeded":
        clear_otp_verify_state(phone)
        return False, "Juda ko'p noto'g'ri urinish. Yangi kod so'rang."
    if status == "expired":
        clear_otp_verify_state(phone)
        return False, "Kod muddati tugagan. Yangi kod so'rang."
    return False, "Kod tekshiruvi muvaffaqiyatsiz. Yangi kod so'rang."


def verify_phone_otp(phone: str, code: str) -> tuple[bool, str | None]:
    if telegram_gateway_session_active(phone):
        return _verify_telegram_otp(phone, code)
    if otp_dev_session_active(phone):
        return verify_otp_dev(phone, code)
    return verify_otp(phone, code)


__all__ = [
    "OtpDevDeliveryError",
    "TelegramGatewayError",
    "is_otp_dev_configured",
    "is_phone_otp_delivery_configured",
    "otp_delivery_channel",
    "otp_dev_enabled",
    "phone_login_otp_code_length",
    "send_phone_login_otp",
    "uses_otp_dev",
    "uses_telegram_gateway",
    "verify_phone_otp",
]
