from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdmin


class AdminMfaStatusView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response({"enabled": False, "enrolled": False})


class AdminMfaEnrollView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request):
        return Response({"detail": "MFA bu nusxada ulanmagan."}, status=503)


class AdminMfaConfirmView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request):
        return Response({"detail": "MFA bu nusxada ulanmagan."}, status=503)


class AdminMfaDisableView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request):
        return Response({"detail": "MFA bu nusxada ulanmagan."}, status=503)


class AdminMfaVerifyView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        return Response({"detail": "MFA bu nusxada ulanmagan."}, status=503)
