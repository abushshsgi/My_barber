from __future__ import annotations

from collections import defaultdict

from django.utils import timezone

from content_seo.models import SeoArticle
from content_seo.services.seo_validation_service import build_summary

LOCALES = ("uz", "ru", "en")


def content_overview_metrics():
    qs = SeoArticle.objects.all()
    slug_count = qs.values("slug").distinct().count()
    locale_rows = qs.count()
    published = qs.filter(
        status=SeoArticle.Status.PUBLISHED,
        published_at__isnull=False,
        published_at__lte=timezone.now(),
    ).count()
    drafts = qs.filter(status=SeoArticle.Status.DRAFT).count()
    in_review = qs.filter(workflow_status=SeoArticle.WorkflowStatus.IN_REVIEW).count()
    approved = qs.filter(workflow_status=SeoArticle.WorkflowStatus.APPROVED).count()
    scheduled = qs.filter(workflow_status=SeoArticle.WorkflowStatus.SCHEDULED).count()
    archived = qs.filter(workflow_status=SeoArticle.WorkflowStatus.ARCHIVED).count()
    pending_ai = qs.filter(ai_review_status=SeoArticle.AiReviewStatus.PENDING).count()

    by_slug: dict[str, set[str]] = defaultdict(set)
    for row in qs.values("slug", "locale"):
        by_slug[row["slug"]].add(row["locale"])
    slugs_with_all = sum(1 for locs in by_slug.values() if all(loc in locs for loc in LOCALES))
    missing_translation_topics = slug_count - slugs_with_all

    seo_issue_rows = 0
    for article in qs.iterator(chunk_size=50):
        summary = build_summary(article)
        if summary["errors"] or summary["warnings"]:
            seo_issue_rows += 1

    recent = list(
        qs.order_by("-updated_at")[:12].values(
            "id",
            "slug",
            "locale",
            "title",
            "status",
            "workflow_status",
            "updated_at",
        )
    )

    return {
        "article_topics": slug_count,
        "locale_versions": locale_rows,
        "published_locale_versions": published,
        "draft_locale_versions": drafts,
        "in_review": in_review,
        "approved": approved,
        "scheduled": scheduled,
        "archived": archived,
        "pending_ai_reviews": pending_ai,
        "topics_missing_translation": max(0, missing_translation_topics),
        "locale_rows_with_seo_issues": seo_issue_rows,
        "recent_updates": recent,
        "data_source": "content_seo.SeoArticle",
        "generated_at": timezone.now().isoformat(),
    }