from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdmin


class AdminNotificationOverviewView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response(
            {
                "notifications_total": 0,
                "dispatches_pending": 0,
                "dispatches_accepted": 0,
                "dispatches_failed": 0,
                "dispatches_skipped": 0,
                "push_tokens_active": 0,
                "categories": [],
                "queue_depth": 0,
                "workers": {"workers": {}, "queue_depth": 0},
            }
        )


class AdminNotificationDispatchesView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response({"count": 0, "next": None, "previous": None, "results": []})


class AdminNotificationTemplatesView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response({"results": []})


class AdminNotificationAnnouncementsView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response({"count": 0, "results": []})

    def post(self, request):
        return Response({"detail": "E'lonlar bu nusxada ulanmagan."}, status=503)


class AdminNotificationAnnouncementActionView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, announcement_id):
        return Response({"detail": "E'lonlar bu nusxada ulanmagan."}, status=503)


class AdminNotificationMonitoringView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response({"ok": True, "queue_depth": 0})
