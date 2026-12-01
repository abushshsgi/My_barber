from __future__ import annotations

import hashlib
from typing import Any

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from content_seo.models import ContentAiJob, ContentAiReviewIssue, ContentTranslationGlossaryTerm, SeoArticle
from content_seo.services.content_ai.budget import assert_within_budget
from content_seo.services.content_ai.provider import ContentAiProviderError, content_ai_provider_status, run_provider_operation
from content_seo.services.content_ai.stale import mark_article_ai_jobs_stale


def _article_snapshot(article: SeoArticle) -> dict[str, Any]:
    return {
        "slug": article.slug,
        "locale": article.locale,
        "title": article.title,
        "seo_title": article.seo_title,
        "meta_description": article.meta_description,
        "excerpt": article.excerpt,
        "content": article.content,
        "related_slugs": article.related_slugs,
    }


def _glossary_for(article: SeoArticle, target_locale: str | None) -> list[dict[str, str]]:
    target = target_locale or article.locale
    rows = ContentTranslationGlossaryTerm.objects.filter(
        source_locale=article.locale,
        target_locale=target,
        is_active=True,
    )[:50]
    return [{"source": r.source_term, "target": r.preferred_translation} for r in rows]


def _execute_job(job: ContentAiJob) -> ContentAiJob:
    article = job.article
    extra = dict(job.input_payload or {})
    op = job.operation
    provider_op = op
    if op == ContentAiJob.Operation.GENERATE_SECTION:
        provider_op = "generate_section"
    try:
        result = run_provider_operation(
            provider_op,
            article_snapshot=_article_snapshot(article),
            extra=extra,
        )
    except ContentAiProviderError as exc:
        job.status = ContentAiJob.Status.FAILED
        job.error_message = f"{exc.code}: {exc.message}"[:500]
        job.completed_at = timezone.now()
        job.save()
        return job

    assert_within_budget(result.estimated_cost_usd)
    job.provider = result.provider
    job.model_name = result.model_name
    job.input_tokens = result.input_tokens
    job.output_tokens = result.output_tokens
    job.estimated_cost_usd = result.estimated_cost_usd
    job.result_payload = result.payload
    job.status = ContentAiJob.Status.COMPLETED
    job.completed_at = timezone.now()
    job.save()

    if op == ContentAiJob.Operation.EDITORIAL_REVIEW:
        issues = result.payload.get("issues") or []
        ContentAiReviewIssue.objects.bulk_create(
            [
                ContentAiReviewIssue(
                    job=job,
                    category=str(item.get("category") or "general")[:64],
                    severity=str(item.get("severity") or "medium")[:16],
                    section=str(item.get("section") or "")[:64],
                    excerpt=str(item.get("excerpt") or "")[:2000],
                    explanation=str(item.get("explanation") or ""),
                    suggested_correction=str(item.get("suggested_correction") or ""),
                    requires_human=bool(item.get("requires_human", True)),
                )
                for item in issues
                if isinstance(item, dict)
            ]
        )
        article.ai_review_status = SeoArticle.AiReviewStatus.COMPLETED
        article.save(update_fields=["ai_review_status", "updated_at"])
    return job


@transaction.atomic
def enqueue_content_ai_job(
    article: SeoArticle,
    *,
    operation: str,
    admin_id: int | None,
    input_payload: dict | None = None,
    idempotency_key: str = "",
) -> ContentAiJob:
    from ai.platform.constants import FEATURE_CONTENT_STUDIO
    from ai.platform.runtime import assert_feature_budget, feature_disabled_message, resolve_provider_model

    disabled = feature_disabled_message(FEATURE_CONTENT_STUDIO)
    if disabled:
        raise ValidationError({"detail": disabled})
    assert_feature_budget(FEATURE_CONTENT_STUDIO)

    status = content_ai_provider_status()
    if status["state"] == "unavailable":
        raise ValidationError({"detail": "AI provayder ulanmagan.", "provider_status": status})

    _resolved_model = resolve_provider_model(FEATURE_CONTENT_STUDIO)
    if _resolved_model:
        status = {**status, "model": _resolved_model}

    payload = input_payload or {}
    idem = (idempotency_key or "").strip()
    if not idem:
        raw = f"{article.id}:{operation}:{article.content_revision}:{hashlib.sha256(str(payload).encode()).hexdigest()[:24]}"
        idem = raw[:96]
    existing = ContentAiJob.objects.filter(article=article, idempotency_key=idem).first()
    if existing and existing.status in {
        ContentAiJob.Status.QUEUED,
        ContentAiJob.Status.RUNNING,
        ContentAiJob.Status.COMPLETED,
    }:
        return existing

    mark_article_ai_jobs_stale(article)
    job = ContentAiJob.objects.create(
        article=article,
        source_revision=article.content_revision,
        operation=operation,
        status=ContentAiJob.Status.RUNNING,
        provider=status.get("provider") or "unavailable",
        model_name=status.get("model") or settings.CONTENT_AI_MODEL,
        input_payload=payload,
        idempotency_key=idem,
        created_by_admin_id=admin_id,
    )
    if operation == ContentAiJob.Operation.TRANSLATE:
        target = (payload.get("target_locale") or "").strip()
        job.input_payload = {
            **payload,
            "glossary_terms": _glossary_for(article, target),
        }
        job.save(update_fields=["input_payload"])
    return _execute_job(job)


def run_editorial_review(article: SeoArticle, *, admin_id: int | None) -> ContentAiJob:
    return enqueue_content_ai_job(
        article,
        operation=ContentAiJob.Operation.EDITORIAL_REVIEW,
        admin_id=admin_id,
        input_payload={"locale": article.locale},
    )


def cancel_job(job: ContentAiJob) -> ContentAiJob:
    if job.status in {ContentAiJob.Status.COMPLETED, ContentAiJob.Status.FAILED, ContentAiJob.Status.CANCELLED}:
        return job
    job.status = ContentAiJob.Status.CANCELLED
    job.cancelled_at = timezone.now()
    job.completed_at = timezone.now()
    job.save()
    return job


def resolve_review_issue(issue: ContentAiReviewIssue, *, action: str, admin_id: int | None) -> ContentAiReviewIssue:
    if issue.job.is_stale or issue.job.source_revision != issue.job.article.content_revision:
        raise ValidationError({"detail": "AI review eskirgan — qayta tahlil qiling."})
    mapping = {
        "accept": ContentAiReviewIssue.Resolution.ACCEPTED,
        "reject": ContentAiReviewIssue.Resolution.REJECTED,
        "apply": ContentAiReviewIssue.Resolution.APPLIED,
    }
    target = mapping.get(action)
    if not target:
        raise ValidationError({"action": "accept, reject yoki apply kerak."})
    if action == "apply" and issue.suggested_correction:
        section = issue.section
        patch: dict[str, Any] = {}
        if section == "meta_description":
            patch["meta_description"] = issue.suggested_correction[:320]
        elif section == "body":
            patch["content"] = issue.suggested_correction
        elif section == "seo_title":
            patch["seo_title"] = issue.suggested_correction[:200]
        else:
            raise ValidationError({"detail": "Bu bo'lim uchun apply qo'llab-quvvatlanmaydi."})
        from content_seo.services.article_service import update_article as apply_patch

        apply_patch(
            issue.job.article,
            patch,
            expected_revision=issue.job.article.content_revision,
            admin_id=admin_id,
        )
    issue.resolution_status = target
    issue.save(update_fields=["resolution_status"])
    return issue