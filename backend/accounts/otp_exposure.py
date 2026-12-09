"""OTP codes may appear in API bodies only for tests/dev and one allowlisted phone."""

from django.conf import settings

from accounts.phone_auth import normalize_uz_phone

# E.164 — faqat shu raqam dev/test rejimida `debug_code` oladi.
OTP_DEBUG_DISPLAY_E164 = "+998997042616"


def _otp_expose_dev_or_test() -> bool:
    if getattr(settings, "MYSALOON_TESTING", False) and getattr(settings, "OTP_EXPOSE_CODE", False):
        return True
    return bool(settings.DEBUG and getattr(settings, "OTP_EXPOSE_CODE", False))


def otp_debug_code_allowed() -> bool:
    """Email / hisob o‘chirish va boshqa endpointlar — faqat dev/test."""
    return _otp_expose_dev_or_test()


def otp_phone_debug_code_enabled() -> bool:
    """Telefon login — dev yoki productionda faqat allowlist uchun `debug_code`."""
    if _otp_expose_dev_or_test():
        return True
    return bool(getattr(settings, "OTP_EXPOSE_ALLOWLIST_ONLY", False))


def phone_e164_for_otp_debug_compare(raw: str | None) -> str | None:
    """Normalize to E.164 (+998…) before allowlist comparison."""
    if not raw:
        return None
    normalized = normalize_uz_phone(raw)
    if normalized:
        return normalized
    digits = "".join(ch for ch in str(raw) if ch.isdigit())
    if digits.startswith("998") and len(digits) == 12:
        return f"+{digits}"
    return None


def otp_debug_code_exposable_for_phone(phone: str | None) -> bool:
    if not otp_phone_debug_code_enabled():
        return False
    e164 = phone_e164_for_otp_debug_compare(phone)
    return e164 == OTP_DEBUG_DISPLAY_E164