from __future__ import annotations

from django.db import transaction

from content_seo.models import SeoArticle, SeoArticleRevision
from content_seo.services.snapshot import ARTICLE_FIELDS_SNAPSHOT, article_snapshot

RESTORE_SKIP = frozenset({"status", "published_at", "workflow_status", "scheduled_publish_at"})


def save_revision(
    article: SeoArticle,
    *,
    summary: str,
    admin_id: int | None,
) -> SeoArticleRevision:
    return SeoArticleRevision.objects.create(
        article=article,
        revision_number=article.content_revision,
        snapshot=article_snapshot(article),
        summary=summary[:200],
        created_by_admin_id=admin_id,
    )


@transaction.atomic
def restore_revision(
    article: SeoArticle,
    revision: SeoArticleRevision,
    *,
    admin_id: int | None,
) -> SeoArticle:
    snap = revision.snapshot or {}
    for field in ARTICLE_FIELDS_SNAPSHOT:
        if field in RESTORE_SKIP:
            continue
        if field in snap:
            setattr(article, field, snap[field])
    save_revision(article, summary=f"Before restore #{revision.revision_number}", admin_id=admin_id)
    article.content_revision += 1
    article.save()
    return article