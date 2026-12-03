from __future__ import annotations

from datetime import date, timedelta

from django.db.models import F, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone

from content_seo.models import (
    SeoArticle,
    SeoArticleBookmark,
    SeoArticleDailyAggregate,
    SeoArticleDailyVisit,
    SeoArticleEngagement,
)


def record_article_view(*, article: SeoArticle, visitor_key: str) -> bool:
    """Count at most one page view per visitor per calendar day (UTC). Returns True if counted."""
    today = timezone.now().date()
    visit, created = SeoArticleDailyVisit.objects.get_or_create(
        article=article,
        metric_date=today,
        visitor_key=visitor_key,
    )
    if not created:
        return False
    agg, _ = SeoArticleDailyAggregate.objects.get_or_create(
        article=article,
        metric_date=today,
    )
    SeoArticleDailyAggregate.objects.filter(pk=agg.pk).update(
        page_views=F("page_views") + 1,
        unique_visitors=F("unique_visitors") + 1,
    )
    return True


def rollup_engagement_for_day(metric_date: date | None = None) -> int:
    """Sync helpful/bookmark counters into daily aggregates from first-party tables."""
    metric_date = metric_date or timezone.now().date()
    updated = 0
    articles = SeoArticle.objects.filter(status=SeoArticle.Status.PUBLISHED)
    for article in articles:
        helpful = SeoArticleEngagement.objects.filter(
            article=article,
            feedback=SeoArticleEngagement.FeedbackKind.HELPFUL,
            created_at__date=metric_date,
        ).count()
        not_helpful = SeoArticleEngagement.objects.filter(
            article=article,
            feedback=SeoArticleEngagement.FeedbackKind.NOT_HELPFUL,
            created_at__date=metric_date,
        ).count()
        bookmarks = SeoArticleBookmark.objects.filter(
            article=article,
            created_at__date=metric_date,
        ).count()
        if not any((helpful, not_helpful, bookmarks)):
            continue
        agg, _ = SeoArticleDailyAggregate.objects.get_or_create(article=article, metric_date=metric_date)
        agg.helpful_votes = helpful
        agg.not_helpful_votes = not_helpful
        agg.bookmarks = bookmarks
        agg.save(update_fields=["helpful_votes", "not_helpful_votes", "bookmarks", "synced_at"])
        updated += 1
    return updated


def first_party_article_stats(*, lookback_days: int = 28) -> list[dict]:
    since = timezone.now().date() - timedelta(days=max(1, lookback_days))
    rows = (
        SeoArticleDailyAggregate.objects.filter(metric_date__gte=since)
        .values("article_id", "article__slug", "article__locale", "article__title")
        .annotate(
            views=Coalesce(Sum("page_views"), 0),
            visitors=Coalesce(Sum("unique_visitors"), 0),
            helpful=Coalesce(Sum("helpful_votes"), 0),
            bookmarks=Coalesce(Sum("bookmarks"), 0),
        )
    )
    return [
        {
            "article_id": str(r["article_id"]),
            "slug": r["article__slug"],
            "locale": r["article__locale"],
            "title": r["article__title"],
            "page_views": int(r["views"] or 0),
            "unique_visitors": int(r["visitors"] or 0),
            "helpful_votes": int(r["helpful"] or 0),
            "bookmarks": int(r["bookmarks"] or 0),
        }
        for r in rows
    ]