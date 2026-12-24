from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView


class NotificationPreferencesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({"preferences": {}})

    def patch(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        return Response({"preferences": data})
