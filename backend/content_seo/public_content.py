"""Public-facing field values — live published snapshot, not in-progress admin edits."""

from __future__ import annotations

from content_seo.models import SeoArticle

PUBLIC_CONTENT_FIELDS = (
    "category",
    "title",
    "seo_title",
    "meta_description",
    "excerpt",
    "content",
    "cover_image_path",
    "cover_alt",
    "cover_width",
    "cover_height",
    "author",
    "reviewed_by",
    "sources",
    "related_morf_service",
    "related_style_ids",
    "related_slugs",
    "conversion_cta_href",
    "conversion_cta_label",
    "conversion_event",
)


def build_public_snapshot(article: SeoArticle) -> dict:
    return {field: getattr(article, field) for field in PUBLIC_CONTENT_FIELDS}


def public_field(article: SeoArticle, field: str):
    if (
        article.status == SeoArticle.Status.PUBLISHED
        and article.published_snapshot
        and field in article.published_snapshot
    ):
        return article.published_snapshot[field]
    return getattr(article, field)