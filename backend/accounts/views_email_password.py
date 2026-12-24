"""Email va parol orqali kirish endpointlari.

Asl `accounts.views_email_password` moduli repoda yo'q. URL lar import qila olishi
uchun shu yerda javob qaytariladi. Email OTP kirish `views_email_otp_auth` da.
"""

from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

_UNAVAILABLE = {
    "detail": "Email va parol orqali kirish hozircha ulanmagan. Email kod orqali kiring.",
}


class EmailRegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        return Response(_UNAVAILABLE, status=503)


class EmailLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        return Response(_UNAVAILABLE, status=503)


class EmailForgotView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        return Response(_UNAVAILABLE, status=503)


class EmailResetView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        return Response(_UNAVAILABLE, status=503)
