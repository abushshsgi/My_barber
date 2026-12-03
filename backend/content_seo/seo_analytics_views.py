import csv
import io

from django.http import HttpResponse
from rest_framework import status
from rest_framework.response import Response

from accounts.permissions import IsAdmin
from ai.views import UnthrottledAPIView
from content_seo.permissions import RequireContentCapability
from content_seo.services.article_analytics import first_party_article_stats
from content_seo.services.google_integrations import analytics_overview, article_performance_rows, sync_ga4, sync_search_console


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


class AdminContentAnalyticsExportView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = "content.view"

    def get(self, request):
        target = (request.query_params.get("target") or "combined").strip().lower()
        buffer = io.StringIO()
        writer = csv.writer(buffer)
        if target == "first_party":
            writer.writerow(["article_id", "slug", "locale", "title", "page_views", "unique_visitors", "helpful_votes", "bookmarks"])
            for row in first_party_article_stats():
                writer.writerow(
                    [
                        row["article_id"],
                        row["slug"],
                        row["locale"],
                        row["title"],
                        row["page_views"],
                        row["unique_visitors"],
                        row["helpful_votes"],
                        row["bookmarks"],
                    ]
                )
        else:
            writer.writerow(
                [
                    "article_id",
                    "slug",
                    "locale",
                    "title",
                    "gsc_clicks",
                    "gsc_impressions",
                    "ga4_sessions",
                    "ga4_conversions",
                ]
            )
            for row in article_performance_rows():
                writer.writerow(
                    [
                        row["article_id"],
                        row["slug"],
                        row["locale"],
                        row["title"],
                        row["gsc_clicks"],
                        row["gsc_impressions"],
                        row["ga4_sessions"],
                        row["ga4_conversions"],
                    ]
                )
        response = HttpResponse(buffer.getvalue(), content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="content-analytics-{target}.csv"'
        return response