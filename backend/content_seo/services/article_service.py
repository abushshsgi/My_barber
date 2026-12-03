from __future__ import annotations

import re
from datetime import datetime

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from content_seo.models import SeoArticle
from content_seo.sanitize import sanitize_article_markdown
from content_seo.seo_validation import validate_seo_article
from content_seo.services.revision_service import save_revision
from content_seo.services.seo_validation_service import persist_validation_run
from content_seo.public_content import build_public_snapshot
from content_seo.services.content_ai.stale import mark_article_ai_jobs_stale
from content_seo.services.media_library import record_usage
from content_seo.services.snapshot import article_snapshot

WRITE_FIELDS = frozenset(
    {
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
        "author_slug",
        "is_featured",
        "homepage_rank",
        "reviewed_by",
        "sources",
        "related_morf_service",
        "related_style_ids",
        "related_slugs",
        "conversion_cta_href",
        "conversion_cta_label",
        "conversion_event",
    }
)


class ArticleConflictError(Exception):
    def __init__(self, current_revision: int):
        self.current_revision = current_revision
        super().__init__("Revision conflict")


class PublicationValidationError(Exception):
    def __init__(self, errors: list[dict]):
        self.errors = errors
        super().__init__("SEO validation failed")


@transaction.atomic
def update_article(
    article: SeoArticle,
    validated_data: dict,
    *,
    expected_revision: int | None,
    admin_id: int | None,
) -> SeoArticle:
    if expected_revision is not None and int(expected_revision) != article.content_revision:
        raise ArticleConflictError(article.content_revision)
    if "content" in validated_data and validated_data["content"] is not None:
        validated_data["content"] = sanitize_article_markdown(validated_data["content"])
    for key, value in validated_data.items():
        if key in WRITE_FIELDS:
            setattr(article, key, value)
    if (
        article.status == SeoArticle.Status.PUBLISHED
        and article.published_snapshot
    ):
        article.pending_public_changes = True
        article.workflow_status = SeoArticle.WorkflowStatus.DRAFT
    save_revision(article, summary="Manual save", admin_id=admin_id)
    article.content_revision += 1
    mark_article_ai_jobs_stale(article)
    article.ai_review_status = SeoArticle.AiReviewStatus.NONE
    article.save()
    if article.cover_image_path:
        record_usage(storage_path=article.cover_image_path, article=article, field="cover")
    for path in set(re.findall(r"content/editorial/[^\s\)\"']+", article.content or "")):
        record_usage(storage_path=path, article=article, field="body")
    return article


def create_article_locale(validated_data: dict) -> SeoArticle:
    slug = validated_data["slug"]
    locale = validated_data["locale"]
    if SeoArticle.objects.filter(slug=slug, locale=locale).exists():
        raise ValidationError({"locale": "Bu slug uchun locale allaqachon mavjud."})
    if validated_data.get("content"):
        validated_data["content"] = sanitize_article_markdown(validated_data["content"])
    return SeoArticle.objects.create(**validated_data)


WORKFLOW_ACTIONS: dict[str, SeoArticle.WorkflowStatus] = {
    "submit_review": SeoArticle.WorkflowStatus.IN_REVIEW,
    "approve": SeoArticle.WorkflowStatus.APPROVED,
    "reject": SeoArticle.WorkflowStatus.DRAFT,
    "revert_draft": SeoArticle.WorkflowStatus.DRAFT,
    "archive": SeoArticle.WorkflowStatus.ARCHIVED,
}


def _clear_editorial_approval(article: SeoArticle) -> None:
    article.approved_at = None


def apply_workflow_action(article: SeoArticle, action: str, payload: dict | None = None) -> SeoArticle:
    payload = payload or {}
    if action == "schedule":
        when_raw = payload.get("scheduled_publish_at")
        if not when_raw:
            raise ValidationError({"scheduled_publish_at": "Vaqt talab qilinadi."})
        try:
            when = datetime.fromisoformat(str(when_raw).replace("Z", "+00:00"))
        except ValueError as exc:
            raise ValidationError({"scheduled_publish_at": "ISO datetime format."}) from exc
        if timezone.is_naive(when):
            when = timezone.make_aware(when, timezone.get_current_timezone())
        if article.workflow_status not in (
            SeoArticle.WorkflowStatus.APPROVED,
            SeoArticle.WorkflowStatus.SCHEDULED,
        ):
            raise ValidationError({"detail": "Nashr jadvali uchun maqola tasdiqlangan (approved) bo'lishi kerak."})
        if not article.approved_at:
            raise ValidationError({"detail": "Jadvalga qo'yishdan oldin maqolani tasdiqlang (approve)."})
        article.workflow_status = SeoArticle.WorkflowStatus.SCHEDULED
        article.scheduled_publish_at = when
        article.save(update_fields=["workflow_status", "scheduled_publish_at", "updated_at"])
        return article

    if action == "cancel_schedule":
        article.workflow_status = SeoArticle.WorkflowStatus.APPROVED
        article.scheduled_publish_at = None
        article.save(update_fields=["workflow_status", "scheduled_publish_at", "updated_at"])
        return article

    if action == "approve":
        article.workflow_status = SeoArticle.WorkflowStatus.APPROVED
        article.approved_at = timezone.now()
        article.save(update_fields=["workflow_status", "approved_at", "updated_at"])
        return article

    target = WORKFLOW_ACTIONS.get(action)
    if not target:
        raise ValidationError({"action": "Noto'g'ri workflow amali."})
    if action == "reject" and article.workflow_status != SeoArticle.WorkflowStatus.IN_REVIEW:
        raise ValidationError({"action": "Faqat tekshiruvdagi maqolani rad etish mumkin."})
    article.workflow_status = target
    if action in ("reject", "revert_draft"):
        _clear_editorial_approval(article)
        article.save(update_fields=["workflow_status", "approved_at", "updated_at"])
    else:
        article.save(update_fields=["workflow_status", "updated_at"])
    return article


@transaction.atomic
def publish_article(article: SeoArticle) -> SeoArticle:
    if article.workflow_status not in (
        SeoArticle.WorkflowStatus.APPROVED,
        SeoArticle.WorkflowStatus.SCHEDULED,
    ):
        raise ValidationError(
            {"workflow_status": "Nashr qilishdan oldin maqolani tasdiqlang (approved)."}
        )
    if article.approved_at is None:
        raise ValidationError({"approved_at": "Tasdiqlanmagan kontentni nashr qilib bo'lmaydi."})
    checks = validate_seo_article(article)
    errors = [c for c in checks if c.kind == "error"]
    persist_validation_run(article)
    if errors:
        raise PublicationValidationError(
            [{"code": e.code, "message": e.message} for e in errors]
        )
    publish_at = timezone.now()
    if article.scheduled_publish_at and article.scheduled_publish_at > publish_at:
        publish_at = article.scheduled_publish_at
    article.published_snapshot = build_public_snapshot(article)
    article.pending_public_changes = False
    article.status = SeoArticle.Status.PUBLISHED
    article.published_at = publish_at
    article.workflow_status = SeoArticle.WorkflowStatus.APPROVED
    article.save()
    return article


def unpublish_article(article: SeoArticle) -> SeoArticle:
    article.status = SeoArticle.Status.DRAFT
    article.published_at = None
    article.published_snapshot = {}
    article.pending_public_changes = False
    article.workflow_status = SeoArticle.WorkflowStatus.APPROVED
    article.save()
    return article


def duplicate_article(article: SeoArticle, target_locale: str) -> SeoArticle:
    if SeoArticle.objects.filter(slug=article.slug, locale=target_locale).exists():
        raise ValidationError({"locale": "Target locale allaqachon mavjud."})
    return SeoArticle.objects.create(
        slug=article.slug,
        locale=target_locale,
        category=article.category,
        title=f"{article.title} (copy)",
        seo_title=article.seo_title,
        meta_description=article.meta_description,
        excerpt=article.excerpt,
        content=article.content,
        cover_image_path=article.cover_image_path,
        cover_alt=article.cover_alt,
        cover_width=article.cover_width,
        cover_height=article.cover_height,
        author=article.author,
        reviewed_by=article.reviewed_by,
        sources=article.sources,
        related_morf_service=article.related_morf_service,
        related_style_ids=article.related_style_ids,
        related_slugs=article.related_slugs,
        conversion_cta_href=article.conversion_cta_href,
        conversion_cta_label=article.conversion_cta_label,
        conversion_event=article.conversion_event,
        status=SeoArticle.Status.DRAFT,
        workflow_status=SeoArticle.WorkflowStatus.DRAFT,
    )


def is_article_live(article: SeoArticle) -> bool:
    return (
        article.status == SeoArticle.Status.PUBLISHED
        and article.published_at is not None
        and article.published_at <= timezone.now()
    )