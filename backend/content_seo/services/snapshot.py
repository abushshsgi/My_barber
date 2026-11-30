from __future__ import annotations

from datetime import datetime

from content_seo.models import SeoArticle

ARTICLE_FIELDS_SNAPSHOT = (
    "slug",
    "locale",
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
    "status",
    "workflow_status",
    "related_morf_service",
    "related_style_ids",
    "related_slugs",
    "conversion_cta_href",
    "conversion_cta_label",
    "conversion_event",
    "published_at",
    "scheduled_publish_at",
)


def article_snapshot(article: SeoArticle) -> dict:
    out: dict = {}
    for field in ARTICLE_FIELDS_SNAPSHOT:
        val = getattr(article, field)
        if isinstance(val, datetime):
            val = val.isoformat() if val else None
        out[field] = val
    return out