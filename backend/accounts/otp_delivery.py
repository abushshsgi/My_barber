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
    TG_STATUS_FAILED,
    TG_STATUS_SENT,
    TG_STATUS_VERIFIED,
    clear_otp_verify_state,
    get_telegram_gateway_request_id,
    mark_telegram_gateway_status,
    otp_dev_session_active,
    otp_verify_locked,
    phone_owns_telegram_request,
    register_failed_otp_attempt,
    store_otp,
    store_telegram_gateway_session,
    telegram_gateway_session_active,
    verify_otp,
)
from accounts.providers.telegram_gateway import (
    TelegramGatewayError,
    check_send_ability,
    check_verification_status,
    normalize_e164_phone,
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
        # Never treat telegram as SMS fallback channel when SMS flag is on
        if channel == "telegram":
            return "app"
        return channel
    return "app"


def send_phone_login_otp(phone: str, *, code: str | None = None) -> None:
    """Telegram Gateway: ability check + send with same request_id (no double charge).

    Never falls back Telegram → SMS.
    """
    if uses_telegram_gateway():
        phone_e164 = normalize_e164_phone(phone)
        if not phone_e164:
            raise TelegramGatewayError("TELEGRAM_INVALID_PHONE", "Telefon raqami Telegram uchun yaroqsiz.")
        # Ability check yields request_id; send with that id is free within scope.
        request_id = check_send_ability(phone_e164)
        # Persist pending ownership before send so a paid request is not orphaned.
        store_telegram_gateway_session(phone_e164, request_id, status="pending")
        try:
            result = send_verification_message(phone_e164, request_id=request_id)
        except TelegramGatewayError:
            mark_telegram_gateway_status(phone_e164, TG_STATUS_FAILED)
            raise
        store_telegram_gateway_session(phone_e164, result.request_id, status=TG_STATUS_SENT)
        return

    if uses_otp_dev():
        send_otp_dev_verification(phone)
        return

    if not auth_sms_enabled():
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

    phone_e164 = normalize_e164_phone(phone) or phone
    request_id = get_telegram_gateway_request_id(phone_e164)
    if not request_id or not telegram_gateway_session_active(phone_e164):
        return False, "Kod muddati tugagan yoki yuborilmagan. Yangi kod so'rang."

    if not phone_owns_telegram_request(phone_e164, request_id):
        return False, "Tasdiq so'rovi bu raqamga tegishli emas."

    try:
        result = check_verification_status(request_id, code)
    except TelegramGatewayError as exc:
        if exc.code in ("INVALID_VERIFICATION_CODE",):
            return register_failed_otp_attempt(phone_e164)
        if exc.code == "TOO_MANY_ATTEMPTS":
            mark_telegram_gateway_status(phone_e164, TG_STATUS_FAILED)
            clear_otp_verify_state(phone_e164)
            return False, exc.message
        if exc.code == "TELEGRAM_REQUEST_EXPIRED":
            mark_telegram_gateway_status(phone_e164, "expired")
            clear_otp_verify_state(phone_e164)
            return False, exc.message
        return False, exc.message

    if result.phone_number and result.phone_number != phone_e164:
        mark_telegram_gateway_status(phone_e164, TG_STATUS_FAILED)
        clear_otp_verify_state(phone_e164)
        return False, "Tasdiq so'rovi bu raqamga tegishli emas."

    status = result.status
    if status == "code_valid":
        mark_telegram_gateway_status(phone_e164, TG_STATUS_VERIFIED)
        clear_otp_verify_state(phone_e164)
        return True, None
    if status == "code_invalid":
        return register_failed_otp_attempt(phone_e164)
    if status == "code_max_attempts_exceeded":
        mark_telegram_gateway_status(phone_e164, TG_STATUS_FAILED)
        clear_otp_verify_state(phone_e164)
        return False, "Juda ko'p noto'g'ri urinish. Yangi kod so'rang."
    if status == "expired":
        mark_telegram_gateway_status(phone_e164, "expired")
        clear_otp_verify_state(phone_e164)
        return False, "Kod muddati tugagan. Yangi kod so'rang."
    return False, "Kod tekshiruvi muvaffaqiyatsiz. Yangi kod so'rang."


def verify_phone_otp(phone: str, code: str) -> tuple[bool, str | None]:
    phone_e164 = normalize_e164_phone(phone) or phone
    if telegram_gateway_session_active(phone_e164) or telegram_gateway_session_active(phone):
        return _verify_telegram_otp(phone_e164 if telegram_gateway_session_active(phone_e164) else phone, code)
    if otp_dev_session_active(phone) or otp_dev_session_active(phone_e164):
        return verify_otp_dev(phone if otp_dev_session_active(phone) else phone_e164, code)
    return verify_otp(phone if phone.startswith("+") else phone_e164, code)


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
