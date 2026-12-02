from __future__ import annotations

import hashlib
from typing import Any

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from content_seo.models import ContentAiJob, ContentAiReviewIssue, ContentTranslationGlossaryTerm, SeoArticle
from content_seo.services.content_ai.budget import estimate_reserve_usd, reserve_budget
from content_seo.services.content_ai.provider import content_ai_provider_status
from content_seo.services.content_ai.queue import enqueue_job_id, should_run_async, signal_cancel
from content_seo.services.content_ai.stale import mark_article_ai_jobs_stale
from content_seo.services.content_ai.worker_ops import run_job_sync


def _glossary_for(article: SeoArticle, target_locale: str | None) -> list[dict[str, str]]:
    target = target_locale or article.locale
    rows = ContentTranslationGlossaryTerm.objects.filter(
        source_locale=article.locale,
        target_locale=target,
        is_active=True,
    )[:50]
    return [{"source": r.source_term, "target": r.preferred_translation} for r in rows]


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

    reserve = estimate_reserve_usd(operation)
    assert_feature_budget(FEATURE_CONTENT_STUDIO, extra_cost=reserve)
    reserved = reserve_budget(reserve)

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
    async_mode = should_run_async()
    job = ContentAiJob.objects.create(
        article=article,
        source_revision=article.content_revision,
        operation=operation,
        status=ContentAiJob.Status.QUEUED if async_mode else ContentAiJob.Status.RUNNING,
        provider=status.get("provider") or "unavailable",
        model_name=status.get("model") or settings.CONTENT_AI_MODEL,
        input_payload=payload,
        idempotency_key=idem,
        created_by_admin_id=admin_id,
        budget_reserved_usd=reserved,
        progress_message="Navbatda" if async_mode else "Ishlanmoqda",
    )
    if operation == ContentAiJob.Operation.TRANSLATE:
        target = (payload.get("target_locale") or "").strip()
        job.input_payload = {
            **payload,
            "glossary_terms": _glossary_for(article, target),
        }
        job.save(update_fields=["input_payload"])

    if async_mode:
        if not enqueue_job_id(str(job.id)):
            job.status = ContentAiJob.Status.RUNNING
            job.save(update_fields=["status"])
            return run_job_sync(str(job.id)) or job
        return job

    return run_job_sync(str(job.id)) or job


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
    signal_cancel(str(job.id))
    job.status = ContentAiJob.Status.CANCELLED
    job.cancelled_at = timezone.now()
    job.completed_at = timezone.now()
    job.save()
    from content_seo.services.content_ai.budget import release_budget_reservation

    release_budget_reservation(job.budget_reserved_usd)
    job.budget_reserved_usd = 0
    job.save(update_fields=["budget_reserved_usd"])
    return job


@transaction.atomic
def retry_job(job: ContentAiJob) -> ContentAiJob:
    """Admin-initiated retry for failed/cancelled jobs (re-enqueues; no duplicate row)."""
    if job.status not in {ContentAiJob.Status.FAILED, ContentAiJob.Status.CANCELLED}:
        raise ValidationError({"detail": "Faqat failed yoki cancelled job qayta ishga tushiriladi."})

    from ai.platform.constants import FEATURE_CONTENT_STUDIO
    from ai.platform.runtime import assert_feature_budget, feature_disabled_message, resolve_provider_model

    disabled = feature_disabled_message(FEATURE_CONTENT_STUDIO)
    if disabled:
        raise ValidationError({"detail": disabled})

    article = job.article
    reserve = estimate_reserve_usd(job.operation)
    assert_feature_budget(FEATURE_CONTENT_STUDIO, extra_cost=reserve)
    reserved = reserve_budget(reserve)

    status = content_ai_provider_status()
    if status["state"] == "unavailable":
        raise ValidationError({"detail": "AI provayder ulanmagan.", "provider_status": status})

    resolved = resolve_provider_model(FEATURE_CONTENT_STUDIO)
    async_mode = should_run_async()

    job.source_revision = article.content_revision
    job.is_stale = False
    job.status = ContentAiJob.Status.QUEUED if async_mode else ContentAiJob.Status.RUNNING
    job.error_message = ""
    job.result_payload = {}
    job.completed_at = None
    job.cancelled_at = None
    job.started_at = None
    job.lease_expires_at = None
    job.progress_percent = 0
    job.progress_message = "Navbatda" if async_mode else "Ishlanmoqda"
    job.retry_count = (job.retry_count or 0) + 1
    job.budget_reserved_usd = reserved
    job.provider = status.get("provider") or job.provider
    job.model_name = (resolved or status.get("model") or settings.CONTENT_AI_MODEL) or job.model_name
    job.save()

    if async_mode:
        if not enqueue_job_id(str(job.id)):
            job.status = ContentAiJob.Status.RUNNING
            job.save(update_fields=["status"])
            return run_job_sync(str(job.id)) or job
        return job

    return run_job_sync(str(job.id)) or job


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