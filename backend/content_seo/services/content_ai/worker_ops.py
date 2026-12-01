"""Execute ContentAiJob rows (sync or worker)."""

from __future__ import annotations

import time
from decimal import Decimal
from typing import Any

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from content_seo.models import ContentAiJob, ContentAiReviewIssue, SeoArticle
from content_seo.services.content_ai.budget import assert_within_budget, release_budget_reservation, reserve_budget
from content_seo.services.content_ai.provider import ContentAiProviderError, run_provider_operation
from content_seo.services.content_ai.queue import cancel_requested
from content_seo.services.content_ai.validation import validate_result_payload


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
    from content_seo.models import ContentTranslationGlossaryTerm

    target = target_locale or article.locale
    rows = ContentTranslationGlossaryTerm.objects.filter(
        source_locale=article.locale,
        target_locale=target,
        is_active=True,
    )[:50]
    return [{"source": r.source_term, "target": r.preferred_translation} for r in rows]


def _brand_context(locale: str) -> str:
    from content_seo.services.brand_knowledge import approved_brand_context

    return approved_brand_context(locale=locale, limit=4000)


def _settle_billing(job: ContentAiJob) -> None:
    if job.billing_settled:
        return
    actual = Decimal(str(job.estimated_cost_usd or 0))
    reserved = Decimal(str(job.budget_reserved_usd or 0))
    if reserved > actual:
        release_budget_reservation(reserved - actual)
    from ai.platform.constants import FEATURE_CONTENT_STUDIO
    from ai.platform.runtime import write_audit_log

    write_audit_log(
        feature_key=FEATURE_CONTENT_STUDIO,
        provider=job.provider,
        model_id=job.model_name,
        status="success" if job.status == ContentAiJob.Status.COMPLETED else "failed",
        cost_usd=actual,
        request_text=job.operation,
        response_text=str(list((job.result_payload or {}).keys())[:8]),
        error_detail=job.error_message or "",
    )
    job.billing_settled = True
    job.save(update_fields=["billing_settled"])


def _apply_progress(job: ContentAiJob, percent: int, message: str = "") -> None:
    job.progress_percent = max(0, min(100, percent))
    if message:
        job.progress_message = message[:200]
    job.save(update_fields=["progress_percent", "progress_message"])


@transaction.atomic
def _claim_job(job_id: str) -> ContentAiJob | None:
    job = ContentAiJob.objects.select_for_update().filter(pk=job_id).first()
    if not job:
        return None
    if job.status == ContentAiJob.Status.CANCELLED:
        return None
    if job.status == ContentAiJob.Status.COMPLETED:
        return None
    if job.status == ContentAiJob.Status.RUNNING and job.lease_expires_at:
        if job.lease_expires_at > timezone.now():
            return None
    lease = timezone.now() + timezone.timedelta(
        seconds=int(getattr(settings, "CONTENT_AI_JOB_TIMEOUT_SEC", 90) or 90) + 30
    )
    job.status = ContentAiJob.Status.RUNNING
    job.started_at = job.started_at or timezone.now()
    job.lease_expires_at = lease
    job.save(update_fields=["status", "started_at", "lease_expires_at"])
    return job


def run_job_sync(job_id: str) -> ContentAiJob | None:
    job = _claim_job(job_id)
    if not job:
        return None

    if cancel_requested(job_id):
        job.status = ContentAiJob.Status.CANCELLED
        job.cancelled_at = timezone.now()
        job.completed_at = timezone.now()
        job.save()
        release_budget_reservation(Decimal(str(job.budget_reserved_usd or 0)))
        job.budget_reserved_usd = Decimal("0")
        job.save(update_fields=["budget_reserved_usd"])
        _settle_billing(job)
        return job

    article = job.article
    if job.is_stale or job.source_revision != article.content_revision:
        job.status = ContentAiJob.Status.FAILED
        job.error_message = "stale: content_revision changed"
        job.completed_at = timezone.now()
        job.save()
        release_budget_reservation(Decimal(str(job.budget_reserved_usd or 0)))
        _settle_billing(job)
        return job

    extra = dict(job.input_payload or {})
    extra["brand_context"] = _brand_context(article.locale)
    if job.operation == ContentAiJob.Operation.TRANSLATE:
        target = (extra.get("target_locale") or "").strip()
        extra["glossary_terms"] = _glossary_for(article, target)

    _apply_progress(job, 10, "Provayderga yuborilmoqda...")
    started = time.monotonic()
    try:
        result = run_provider_operation(
            job.operation,
            article_snapshot=_article_snapshot(article),
            extra=extra,
        )
    except ContentAiProviderError as exc:
        job.retry_count = (job.retry_count or 0) + 1
        if job.retry_count <= (job.max_retries or 3) and exc.code in {
            "provider_network",
            "provider_http",
            "empty_response",
        }:
            job.status = ContentAiJob.Status.QUEUED
            job.progress_message = f"Qayta urinish ({job.retry_count}/{job.max_retries})"
            job.lease_expires_at = None
            job.save()
            from content_seo.services.content_ai.queue import enqueue_job_id

            enqueue_job_id(str(job.id))
            return job
        job.status = ContentAiJob.Status.FAILED
        job.error_message = f"{exc.code}: {exc.message}"[:500]
        job.completed_at = timezone.now()
        job.save()
        release_budget_reservation(Decimal(str(job.budget_reserved_usd or 0)))
        _settle_billing(job)
        return job

    _apply_progress(job, 70, "Natija tekshirilmoqda...")
    err = validate_result_payload(job.operation, result.payload)
    if err:
        job.status = ContentAiJob.Status.FAILED
        job.error_message = err[:500]
        job.completed_at = timezone.now()
        job.save()
        release_budget_reservation(Decimal(str(job.budget_reserved_usd or 0)))
        _settle_billing(job)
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
    job.progress_percent = 100
    job.progress_message = "Tayyor"
    job.lease_expires_at = None
    job.save()

    if job.operation == ContentAiJob.Operation.EDITORIAL_REVIEW:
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

    if job.operation == ContentAiJob.Operation.AD_COPY:
        from content_seo.services.social_studio import apply_social_job_to_draft

        apply_social_job_to_draft(job)

    _settle_billing(job)
    _ = time.monotonic() - started
    return job