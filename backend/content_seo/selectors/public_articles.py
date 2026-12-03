from __future__ import annotations

from django.db.models import Q, QuerySet
from django.utils import timezone

from content_seo.models import ContentEditorialAuthor, SeoArticle


def published_queryset() -> QuerySet[SeoArticle]:
    return SeoArticle.objects.filter(
        status=SeoArticle.Status.PUBLISHED,
        published_at__isnull=False,
        published_at__lte=timezone.now(),
    )


def list_public_articles(
    *,
    locale: str,
    category: str = "",
    author_slug: str = "",
    q: str = "",
    featured_only: bool = False,
    page: int = 1,
    page_size: int = 24,
) -> dict:
    page = max(1, page)
    page_size = min(max(1, page_size), 50)
    qs = published_queryset().filter(locale=locale)
    if category:
        qs = qs.filter(category=category)
    if author_slug:
        qs = qs.filter(
            Q(author_slug=author_slug) | Q(author_slug="", author__iexact=author_slug)
        )
    if featured_only:
        qs = qs.filter(is_featured=True)
    if q:
        needle = q.strip()
        if needle:
            qs = qs.filter(Q(title__icontains=needle) | Q(excerpt__icontains=needle))
    qs = qs.order_by("-homepage_rank", "-published_at", "-updated_at")
    total = qs.count()
    offset = (page - 1) * page_size
    rows = list(qs[offset : offset + page_size])
    return {
        "results": rows,
        "count": total,
        "page": page,
        "page_size": page_size,
        "has_next": offset + page_size < total,
    }


def public_categories(locale: str) -> list[dict]:
    qs = (
        published_queryset()
        .filter(locale=locale)
        .exclude(category="")
        .values("category")
        .distinct()
        .order_by("category")
    )
    return [{"slug": row["category"], "count": published_queryset().filter(locale=locale, category=row["category"]).count()} for row in qs]


def public_author_detail(slug: str) -> ContentEditorialAuthor | None:
    try:
        return ContentEditorialAuthor.objects.get(slug=slug, is_active=True)
    except ContentEditorialAuthor.DoesNotExist:
        return None