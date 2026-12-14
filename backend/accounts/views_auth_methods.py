"""Public auth capability metadata — no secrets."""

from __future__ import annotations

from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.auth_flags import auth_methods_status
from accounts.throttles import AuthIPThrottle


class AuthMethodsView(APIView):
    """GET — which customer auth methods are currently available."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPThrottle]

    def get(self, request):
        methods = auth_methods_status()
        return Response(
            {
                "methods": methods,
                "sms_disabled": not methods.get("sms"),
                "default": (
                    "telegram"
                    if methods.get("telegram")
                    else "email_otp"
                    if methods.get("email_otp")
                    else "google"
                    if methods.get("google")
                    else None
                ),
            }
        )
