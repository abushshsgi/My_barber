from rest_framework import status
from rest_framework.response import Response

from accounts.permissions import IsAdmin
from ai.views import UnthrottledAPIView
from content_seo.permissions import RequireContentCapability
from content_seo.services.google_integrations import analytics_overview, sync_ga4, sync_search_console


class AdminContentSeoAnalyticsOverviewView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = "content.view"

    def get(self, request):
        return Response(analytics_overview())


class AdminContentSeoAnalyticsSyncView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = "content.view"

    def post(self, request):
        target = (request.data.get("target") or "all").strip().lower()
        out: dict = {}
        if target in {"gsc", "all"}:
            out["gsc"] = sync_search_console()
        if target in {"ga4", "all"}:
            out["ga4"] = sync_ga4()
        return Response(out, status=status.HTTP_202_ACCEPTED)