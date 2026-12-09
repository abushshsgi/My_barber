"""DRF throttles for auth and salon MVP endpoints (IP or user scoped)."""

import logging
import math
import os

from accounts.phone_auth import normalize_uz_phone
from rest_framework.exceptions import Throttled
from rest_framework.throttling import AnonRateThrottle, SimpleRateThrottle, UserRateThrottle

logger = logging.getLogger(__name__)


def throttle_cache_fail_open_enabled() -> bool:
    """Izolyatsiya qilingan QA/CI — kesh uzilganda API ni 500 ga tushirmaslik (auth bundan mustasno)."""
    if os.environ.get("MYSALOON_QA_ISOLATED", "").lower() in ("1", "true", "yes"):
        return True
    if os.environ.get("MYSALOON_FORCE_SQLITE_TESTS", "").lower() in ("1", "true", "yes"):
        return True
    return False


class CacheFailOpenMixin:
    """Kesh (Redis) uzilsa umumiy DDoS limiti butun API ni 500 ga tushirmasin (faqat QA rejimida)."""

    def allow_request(self, request, view):
        try:
            return super().allow_request(request, view)
        except Throttled:
            raise
        except Exception:
            if not throttle_cache_fail_open_enabled():
                logger.error(
                    "Throttle cache unavailable (scope=%s) — so'rov rad etildi (production fail-closed)",
                    getattr(self, "scope", "?"),
                    exc_info=True,
                )
                return False
            logger.warning(
                "Throttle cache unavailable (scope=%s) — QA so'rov o'tkazildi",
                getattr(self, "scope", "?"),
                exc_info=True,
            )
            return True


def raise_friendly_throttled(wait: float | None, message: str) -> None:
    """DRF Throttled wait bilan inglizcha 'Expected available…' qo'shmaydi — o'zimiz formatlaymiz."""
    detail = message
    wait_s: int | None = None
    if wait is not None:
        wait_s = max(1, math.ceil(wait))
        if wait_s >= 60:
            mins = math.ceil(wait_s / 60)
            detail = f"{message.rstrip('.')}. Taxminan {mins} daqiqadan keyin qayta urinib ko'ring."
        else:
            detail = f"{message.rstrip('.')}. Taxminan {wait_s} soniyadan keyin qayta urinib ko'ring."
    exc = Throttled(detail=detail)
    exc.wait = wait_s
    raise exc


class FriendlyThrottleMixin:
    """APIView mixin — throttle xabarini o'zbekcha qaytaradi."""

    throttle_detail = "So'rov limiti tugadi. Biroz kutib qayta urinib ko'ring."

    def throttled(self, request, wait):
        raise_friendly_throttled(wait, self.throttle_detail)


class AuthIPThrottle(SimpleRateThrottle):
    """Limit login and barber registration by client IP."""

    scope = "auth"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}

    def allow_request(self, request, view):
        try:
            return super().allow_request(request, view)
        except Throttled:
            raise
        except Exception:
            logger.error(
                "Auth throttle cache unavailable — login rad etildi (fail-closed)",
                exc_info=True,
            )
            return False

    def throttle_failure(self):
        raise_friendly_throttled(
            self.wait(),
            "Juda ko'p urinish (daqiqada 12 ta). 1 daqiqa kutib qayta urinib ko'ring",
        )


class BarberCheckThrottle(SimpleRateThrottle):
    """Email/telefon mavjudligini tekshirish — enumeration himoya."""

    scope = "barber_check"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}

    def throttle_failure_message(self):
        return "Tekshiruv limiti tugadi. Biroz kutib qayta urinib ko'ring."


class _PhoneAuthThrottleMixin:
    def throttle_failure(self):
        raise_friendly_throttled(self.wait(), "Juda ko'p urinish qilindi")


class PhoneSendThrottle(_PhoneAuthThrottleMixin, SimpleRateThrottle):
    """OTP yuborish — IP bo'yicha qattiq limit (SMS spam / DDoS)."""

    scope = "phone_send"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class PhoneVerifyThrottle(_PhoneAuthThrottleMixin, SimpleRateThrottle):
    """OTP tekshirish — brute-force oldini olish."""

    scope = "phone_verify"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class PhoneScopedSendThrottle(_PhoneAuthThrottleMixin, SimpleRateThrottle):
    """OTP yuborish — telefon raqami bo'yicha limit (IP almashtirish hujumlari)."""

    scope = "phone_send_per_number"

    def get_cache_key(self, request, view):
        phone = normalize_uz_phone(getattr(request, "data", {}).get("phone"))
        if not phone:
            return None
        return self.cache_format % {"scope": self.scope, "ident": phone}


class PhoneScopedVerifyThrottle(_PhoneAuthThrottleMixin, SimpleRateThrottle):
    """OTP tekshirish — telefon raqami bo'yicha limit."""

    scope = "phone_verify_per_number"

    def get_cache_key(self, request, view):
        phone = normalize_uz_phone(getattr(request, "data", {}).get("phone"))
        if not phone:
            return None
        return self.cache_format % {"scope": self.scope, "ident": phone}


class AccountDeletionRequestThrottle(SimpleRateThrottle):
    """Public deletion requests — IP limit on top of the one-per-hour cache gate."""

    scope = "account_deletion_request"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class AccountDeletionVerifyThrottle(SimpleRateThrottle):
    """Public deletion OTP checks. Per-request attempt caps live in the model."""

    scope = "account_deletion_verify"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class PhoneCheckThrottle(SimpleRateThrottle):
    """Telefon tekshirish — enumeration / spam."""

    scope = "phone_check"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class SalonSearchThrottle(SimpleRateThrottle):
    scope = "salon_search"

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = request.user.pk
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class SalonJoinThrottle(SimpleRateThrottle):
    scope = "salon_join"

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = request.user.pk
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class ApiAnonRateThrottle(CacheFailOpenMixin, AnonRateThrottle):
    """Anonim so'rovlar — umumiy DDoS himoya."""

    scope = "anon"


class ApiUserRateThrottle(CacheFailOpenMixin, UserRateThrottle):
    """Autentifikatsiyalangan foydalanuvchi — umumiy limit."""

    scope = "user"


class ReferralThrottle(UserRateThrottle):
    """Referal kod/statistika o'qish — foydalanuvchi bo'yicha limit."""

    scope = "referral"


class WalletGiftThrottle(AuthIPThrottle):
    scope = "wallet_gift"


class WalletTopUpThrottle(AuthIPThrottle):
    scope = "wallet_topup"


class WalletCardInitThrottle(SimpleRateThrottle):
    """Karta to'ldirish init — DDoS / spam himoya (user + IP)."""

    scope = "wallet_card_init"

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = f"u{getattr(request.user, 'pk', None)}:{self.get_ident(request)}"
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class WalletCardClaimThrottle(SimpleRateThrottle):
    """'To'ladim' claim — spam / flood himoya."""

    scope = "wallet_card_claim"

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = f"u{getattr(request.user, 'pk', None)}:{self.get_ident(request)}"
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class BarberWriteThrottle(SimpleRateThrottle):
    scope = "barber_write"

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = getattr(request.user, "pk", None) or self.get_ident(request)
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class BarberPayoutThrottle(SimpleRateThrottle):
    scope = "barber_payout"

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = getattr(request.user, "pk", None) or self.get_ident(request)
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class BarberBroadcastThrottle(SimpleRateThrottle):
    scope = "barber_broadcast"

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = getattr(request.user, "pk", None) or self.get_ident(request)
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class BarberPromoThrottle(SimpleRateThrottle):
    scope = "barber_promo"

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = getattr(request.user, "pk", None) or self.get_ident(request)
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class AiGenerateUserThrottle(CacheFailOpenMixin, UserRateThrottle):
    """Expensive AI generation. Quota checks stay in the subscription service."""

    scope = "ai_generate"


class WalletQrPayThrottle(SimpleRateThrottle):
    """QR to'lov — flood / brute-force himoya."""

    scope = "wallet_qr_pay"

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = f"u{getattr(request.user, 'pk', None)}:{self.get_ident(request)}"
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class WalletQrResolveThrottle(SimpleRateThrottle):
    scope = "wallet_qr_resolve"

    def get_cache_key(self, request, view):
        if request.user and request.user.is_authenticated:
            ident = f"u{getattr(request.user, 'pk', None)}:{self.get_ident(request)}"
        else:
            ident = self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}
