from django.utils import timezone
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.auth_flags import auth_google_enabled
from accounts.google_auth import (
    GoogleAuthError,
    get_or_create_user_from_google,
    is_google_auth_configured,
    verify_google_id_token,
)
from accounts.throttles import AuthIPThrottle
from accounts.views_phone_auth import _auth_success_body


class GoogleLoginView(APIView):
    """POST { id_token } — Google ID token bilan kirish yoki ro'yxatdan o'tish."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPThrottle]

    def post(self, request):
        if not auth_google_enabled() or not is_google_auth_configured():
            return Response(
                {
                    "detail": "Google kirish sozlanmagan.",
                    "error_code": "AUTH_METHOD_DISABLED",
                },
                status=503,
            )

        id_token = request.data.get("id_token") or request.data.get("credential")
        client_nonce = request.data.get("nonce")
        if client_nonce is not None and not isinstance(client_nonce, str):
            client_nonce = str(client_nonce)
        try:
            profile = verify_google_id_token(id_token, client_nonce=client_nonce)
            user, is_new = get_or_create_user_from_google(profile)
        except GoogleAuthError as exc:
            body = {"detail": exc.message, "error_code": getattr(exc, "code", "GOOGLE_AUTH_ERROR")}
            return Response(body, status=exc.status)

        if not user.is_active:
            return Response({"detail": "Akkaunt faol emas."}, status=403)

        from accounts.models import User
        from wallet.services.wallet_service import WalletService

        if is_new:
            from barbers.customer_invite import apply_signup_invites

            apply_signup_invites(
                new_user=user,
                referral_code=request.data.get("referral_code"),
                barber_invite_code=request.data.get("barber_invite_code"),
            )

        User.objects.filter(pk=user.pk).update(last_login=timezone.now())
        WalletService.ensure_wallet(user)
        try:
            from analytics.hooks import link_request_visitor

            link_request_visitor(request, user)
        except Exception:
            pass
        return Response(_auth_success_body(user, is_new=is_new, request=request))
