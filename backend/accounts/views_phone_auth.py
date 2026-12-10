import os

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from barbers.models import Barber

from .models import User
from .phone_utils import (
    PHONE_ALREADY_REGISTERED,
    customer_has_account,
    customer_signup_blocked_reason,
)
from .phone_auth import (
    OTP_RESEND_COOLDOWN_SECONDS,
    clear_password_failures,
    daily_send_blocked,
    generate_otp_code,
    increment_daily_send,
    mark_otp_sent,
    normalize_uz_phone,
    password_lock_seconds_remaining,
    password_login_locked,
    phone_to_internal_email,
    record_password_failure,
    resend_blocked,
    resend_seconds_remaining,
)
from .otp_delivery import (
    otp_delivery_channel,
    phone_login_otp_code_length,
    send_phone_login_otp,
    uses_otp_dev,
    verify_phone_otp,
)
from .serializers import UserSerializer
from .sms_otp import is_sms_provider_configured
from .throttles import (
    AuthIPThrottle,
    PhoneCheckThrottle,
    PhoneScopedSendThrottle,
    PhoneScopedVerifyThrottle,
    PhoneSendThrottle,
    PhoneVerifyThrottle,
)


def _expose_debug_code() -> bool:
    """SMS ulanmagan — kod ilovada; yoki DEBUG + OTP_EXPOSE_CODE (dev)."""
    if not is_sms_provider_configured():
        return True
    if not settings.DEBUG:
        return False
    return os.environ.get("OTP_EXPOSE_CODE", "").lower() in (
        "1",
        "true",
        "yes",
    )


def _issue_tokens(user: User, request=None) -> tuple[str, str, int | None]:
    from accounts.session_service import record_user_session

    refresh = RefreshToken.for_user(user)
    session_id = None
    if request is not None:
        session = record_user_session(user, refresh, request)
        session_id = session.pk
    return str(refresh.access_token), str(refresh), session_id


def _parse_phone_auth_intent(raw: object) -> str:
    intent = (raw or "login").strip().lower() if isinstance(raw, str) else "login"
    return intent if intent in {"login", "register"} else "login"


def _get_or_create_user_by_phone(phone: str) -> tuple[User, bool]:
    user = User.objects.filter(phone=phone, is_active=True).first()
    if user:
        return user, False

    email = phone_to_internal_email(phone)
    user = User.objects.filter(email__iexact=email, is_active=True).first()
    if user:
        if not user.phone:
            user.phone = phone
            user.save(update_fields=["phone"])
        return user, False

    try:
        with transaction.atomic():
            user = User.objects.create(
                email=email,
                username=email,
                phone=phone,
                role=User.Role.USER,
                password=make_password(None),
            )
            return user, True
    except IntegrityError:
        user = User.objects.filter(phone=phone, is_active=True).first()
        if user:
            return user, False
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user:
            if not user.phone:
                user.phone = phone
                user.save(update_fields=["phone"])
            return user, False
        raise


class PhoneSendCodeView(APIView):
    """POST { phone } — 4 xonali OTP yuborish (login = signup)."""

    permission_classes = [AllowAny]
    throttle_classes = [
        PhoneSendThrottle,
        PhoneScopedSendThrottle,
        AuthIPThrottle,
    ]

    def post(self, request):
        phone = normalize_uz_phone(request.data.get("phone"))
        intent = _parse_phone_auth_intent(request.data.get("intent"))
        if not phone:
            return Response({"detail": "Telefon raqami noto'g'ri."}, status=400)

        registered = customer_has_account(phone)
        block_reason = customer_signup_blocked_reason(phone, intent)
        if block_reason:
            return Response({"detail": block_reason}, status=400)

        if daily_send_blocked(phone):
            return Response(
                {
                    "detail": "Bugun juda ko'p kod so'raldi. Ertaga yoki parol bilan kiring.",
                    "retry_after": 3600,
                },
                status=429,
            )

        if resend_blocked(phone):
            retry_after = resend_seconds_remaining(phone) or OTP_RESEND_COOLDOWN_SECONDS
            return Response(
                {
                    "detail": "Yangi kod uchun biroz kuting.",
                    "retry_after": retry_after,
                },
                status=429,
            )

        code: str | None = None
        try:
            if uses_otp_dev():
                send_phone_login_otp(phone)
            else:
                code = generate_otp_code()
                send_phone_login_otp(phone, code=code)
        except Exception as exc:
            import logging

            logging.getLogger(__name__).error(
                "OTP delivery failed phone=%s error=%s", phone, type(exc).__name__
            )
            return Response(
                {
                    "detail": "Tasdiq kodi yuborilmadi. SMS xizmati hozircha ishlamayapti.",
                    "delivery": "unavailable",
                },
                status=503,
            )

        mark_otp_sent(phone)
        increment_daily_send(phone)

        channel = otp_delivery_channel()
        if channel == "telegram":
            detail = "Tasdiq kodi Telegramga yuborildi."
        elif channel == "sms":
            detail = "Tasdiq kodi SMS orqali yuborildi."
        else:
            detail = "Tasdiq kodi tayyor — quyidagi kodni kiriting (SMS hali ulanmagan)."
        body: dict[str, str | int | bool] = {
            "detail": detail,
            "phone": phone,
            "registered": registered,
            "delivery": channel,
            "code_length": phone_login_otp_code_length(),
            "resend_after": OTP_RESEND_COOLDOWN_SECONDS,
        }
        if code and _expose_debug_code():
            body["debug_code"] = code
        return Response(body)


def _auth_success_body(user: User, is_new: bool = False, request=None) -> dict:
    access, refresh, session_id = _issue_tokens(user, request)
    body: dict = {
        "access": access,
        "refresh": refresh,
        "user": UserSerializer(user).data,
        "is_new_user": is_new,
    }
    if session_id is not None:
        body["session_id"] = session_id
    return body


class PhoneCheckView(APIView):
    """POST { phone } — parol o'rnatilganmi (login yo'lini tanlash uchun)."""

    permission_classes = [AllowAny]
    throttle_classes = [PhoneCheckThrottle, AuthIPThrottle]

    def post(self, request):
        phone = normalize_uz_phone(request.data.get("phone"))
        if not phone:
            return Response({"detail": "Telefon raqami noto'g'ri."}, status=400)

        user = User.objects.filter(phone=phone, role=User.Role.USER, is_active=True).first()
        return Response(
            {
                "phone": phone,
                "has_password": bool(user and user.has_usable_password()),
                "registered": user is not None,
            }
        )


class PhonePasswordLoginView(APIView):
    """POST { phone, password } — parol bilan tez kirish."""

    permission_classes = [AllowAny]
    throttle_classes = [PhoneVerifyThrottle, AuthIPThrottle]

    def post(self, request):
        phone = normalize_uz_phone(request.data.get("phone"))
        password = request.data.get("password") or ""
        if not phone:
            return Response({"detail": "Telefon raqami noto'g'ri."}, status=400)
        if not password:
            return Response({"detail": "Parolni kiriting."}, status=400)

        if password_login_locked(phone):
            retry_after = password_lock_seconds_remaining(phone) or 900
            return Response(
                {
                    "detail": "Juda ko'p noto'g'ri urinish. Biroz kuting.",
                    "retry_after": retry_after,
                },
                status=429,
            )

        user = User.objects.filter(phone=phone, role=User.Role.USER, is_active=True).first()
        if not user or not user.has_usable_password() or not user.check_password(password):
            record_password_failure(phone)
            return Response(
                {"detail": "Telefon yoki parol noto'g'ri."},
                status=400,
            )
        clear_password_failures(phone)
        if not user.is_active:
            return Response({"detail": "Akkaunt faol emas."}, status=403)

        User.objects.filter(pk=user.pk).update(last_login=timezone.now())
        from wallet.services.wallet_service import WalletService

        WalletService.ensure_wallet(user)
        return Response(_auth_success_body(user, is_new=False, request=request))


class PhoneSetPasswordView(APIView):
    """POST { password } — OTP dan keyin yoki sozlamalardan (birinchi marta)."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [AuthIPThrottle]

    def post(self, request):
        user = request.user
        if not (user.phone or "").strip():
            return Response(
                {"detail": "Google hisobida parol yo'q. Parol faqat telefon raqam bilan kirishda ishlaydi."},
                status=400,
            )
        if user.has_usable_password():
            return Response(
                {"detail": "Parol allaqachon o'rnatilgan. Sozlamalardan o'zgartiring."},
                status=400,
            )
        password = (request.data.get("password") or "").strip()
        if len(password) < 8:
            return Response(
                {"detail": "Parol kamida 8 belgidan iborat bo'lishi kerak."},
                status=400,
            )
        user.set_password(password)
        user.save(update_fields=["password"])
        return Response({"detail": "Parol saqlandi.", "user": UserSerializer(user).data})


class PhoneChangePasswordView(APIView):
    """POST { old_password, new_password } — sozlamalardan parolni yangilash."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [AuthIPThrottle]

    def post(self, request):
        user = request.user
        if not user.has_usable_password():
            return Response(
                {"detail": "Avval parol o'rnating."},
                status=400,
            )
        old_password = request.data.get("old_password") or ""
        new_password = (request.data.get("new_password") or "").strip()
        if not user.check_password(old_password):
            return Response({"detail": "Joriy parol noto'g'ri."}, status=400)
        if len(new_password) < 8:
            return Response(
                {"detail": "Yangi parol kamida 8 belgidan iborat bo'lishi kerak."},
                status=400,
            )
        user.set_password(new_password)
        user.save(update_fields=["password"])
        return Response({"detail": "Parol yangilandi.", "user": UserSerializer(user).data})


class PhoneVerifyView(APIView):
    """POST { phone, code } -> { access, refresh, user, is_new_user }."""

    permission_classes = [AllowAny]
    throttle_classes = [
        PhoneVerifyThrottle,
        PhoneScopedVerifyThrottle,
        AuthIPThrottle,
    ]

    def post(self, request):
        phone = normalize_uz_phone(request.data.get("phone"))
        code = (request.data.get("code") or "").strip()
        intent = _parse_phone_auth_intent(request.data.get("intent"))
        if not phone:
            return Response({"detail": "Telefon raqami noto'g'ri."}, status=400)
        if len(code) not in (4, 6) or not code.isdigit():
            return Response({"detail": "4 yoki 6 raqamli kodni kiriting."}, status=400)

        ok, err = verify_phone_otp(phone, code)
        if not ok:
            return Response({"detail": err}, status=400)

        block_reason = customer_signup_blocked_reason(phone, intent)
        if block_reason:
            return Response({"detail": block_reason}, status=400)

        user, is_new = _get_or_create_user_by_phone(phone)
        if intent == "register" and not is_new:
            return Response({"detail": PHONE_ALREADY_REGISTERED}, status=400)
        if not user.is_active:
            return Response({"detail": "Akkaunt faol emas."}, status=403)

        if is_new:
            from barbers.customer_invite import apply_signup_invites

            apply_signup_invites(
                new_user=user,
                referral_code=request.data.get("referral_code"),
                barber_invite_code=request.data.get("barber_invite_code"),
            )

        User.objects.filter(pk=user.pk).update(last_login=timezone.now())
        from wallet.services.wallet_service import WalletService

        WalletService.ensure_wallet(user)
        try:
            from analytics.hooks import link_request_visitor

            link_request_visitor(request, user)
        except Exception:
            pass
        return Response(_auth_success_body(user, is_new=is_new, request=request))
