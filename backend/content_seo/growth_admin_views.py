from __future__ import annotations

from rest_framework.exceptions import NotFound
from rest_framework.response import Response

from accounts.permissions import IsAdmin
from ai.views import UnthrottledAPIView
from accounts.content_roles import CONTENT_SEO, CONTENT_VIEW
from content_seo.permissions import RequireContentCapability
from content_seo.admin_views import AdminContentArticleDetailView
from content_seo.services.growth_engine import (
    compute_readiness_score,
    content_performance_rows,
    duplicate_content_candidates,
    editorial_quality_gate,
    growth_overview,
    publishing_queue,
    recommend_internal_links,
    scan_internal_links,
    validate_trilingual_metadata,
)


class AdminContentGrowthOverviewView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW

    def get(self, request):
        lookback = int(request.query_params.get("lookback_days") or 28)
        return Response(
            {
                **growth_overview(),
                "publishing_queue": publishing_queue(limit=25),
                "content_performance": content_performance_rows(lookback_days=lookback)[:40],
            }
        )


class AdminContentArticleGrowthView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_SEO

    def get(self, request, article_id: str):
        article = AdminContentArticleDetailView().get_object(article_id)
        return Response(
            {
                "readiness": compute_readiness_score(article),
                "quality_gate": editorial_quality_gate(article),
                "duplicate_candidates": duplicate_content_candidates(article),
                "internal_link_recommendations": recommend_internal_links(article),
                "internal_link_issues": scan_internal_links(article),
                "locale_metadata": validate_trilingual_metadata(article.slug),
            }
        )


class AdminContentSlugGrowthLocalesView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_SEO

    def get(self, request, slug: str):
        if not slug:
            raise NotFound()
        return Response(validate_trilingual_metadata(slug))