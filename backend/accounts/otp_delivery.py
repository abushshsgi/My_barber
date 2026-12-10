"""Telefon OTP yuborish/tasdiqlash — mahalliy SMS/Telegram yoki OTP.dev."""

from __future__ import annotations

from accounts.otp_dev_provider import (
    is_otp_dev_configured,
    otp_dev_code_length,
    send_otp_dev_verification,
    uses_otp_dev,
    verify_otp_dev,
)
from accounts.phone_auth import otp_dev_session_active, store_otp, verify_otp
from accounts.sms_otp import (
    DeliveryChannel,
    is_sms_provider_configured,
    otp_delivery_channel as sms_delivery_channel,
    send_login_otp,
)


def phone_login_otp_code_length() -> int:
    if uses_otp_dev():
        return otp_dev_code_length()
    return 4


def is_phone_otp_delivery_configured() -> bool:
    if uses_otp_dev():
        return True
    return is_sms_provider_configured()


def otp_delivery_channel() -> DeliveryChannel:
    if uses_otp_dev():
        return "sms"
    return sms_delivery_channel()


def send_phone_login_otp(phone: str, *, code: str | None = None) -> None:
    if uses_otp_dev():
        send_otp_dev_verification(phone)
        return

    if code is None:
        raise ValueError("Mahalliy OTP uchun code kerak.")
    store_otp(phone, code)
    send_login_otp(phone, code)


def verify_phone_otp(phone: str, code: str) -> tuple[bool, str | None]:
    if otp_dev_session_active(phone):
        return verify_otp_dev(phone, code)
    return verify_otp(phone, code)