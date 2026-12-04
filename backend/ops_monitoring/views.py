from rest_framework.response import Response

from accounts.permissions import IsAdmin
from ai.views import UnthrottledAPIView
from ops_monitoring.collector import collect_metrics
from ops_monitoring.models import MonitoringAlert, MonitoringSnapshot


class AdminMonitoringDashboardView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        latest = MonitoringSnapshot.objects.order_by("-collected_at").first()
        alerts = MonitoringAlert.objects.filter(status=MonitoringAlert.Status.OPEN).order_by("-last_seen_at")[:30]
        history = MonitoringAlert.objects.order_by("-last_seen_at")[:50]
        return Response(
            {
                "live": collect_metrics(),
                "latest_snapshot": latest.metrics if latest else None,
                "latest_snapshot_at": latest.collected_at.isoformat() if latest else None,
                "open_alerts": [
                    {
                        "id": str(a.id),
                        "dedupe_key": a.dedupe_key,
                        "severity": a.severity,
                        "title": a.title,
                        "detail": a.detail,
                        "last_seen_at": a.last_seen_at.isoformat(),
                    }
                    for a in alerts
                ],
                "alert_history": [
                    {
                        "id": str(a.id),
                        "dedupe_key": a.dedupe_key,
                        "severity": a.severity,
                        "status": a.status,
                        "title": a.title,
                        "resolved_at": a.resolved_at.isoformat() if a.resolved_at else None,
                    }
                    for a in history
                ],
            }
        )


class AdminMonitoringCollectView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def post(self, request):
        from ops_monitoring.collector import persist_snapshot_and_alerts

        return Response(persist_snapshot_and_alerts())