from __future__ import annotations

from django.conf import settings
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from content_seo.models import ContentAiJob, ContentAiReviewIssue, SeoArticle


def assert_mock_provider_allowed() -> None:
    if not getattr(settings, "CONTENT_AI_MOCK_ONLY", True):
        raise ValidationError({"detail": "Paid AI execution is disabled. Use mock provider only."})


def mark_article_ai_jobs_stale(article: SeoArticle) -> None:
    ContentAiJob.objects.filter(article=article, is_stale=False).update(is_stale=True)


def _mock_review_issues(article: SeoArticle) -> list[dict]:
    issues: list[dict] = []
    if len((article.meta_description or "").strip()) < 40:
        issues.append(
            {
                "category": "metadata",
                "severity": ContentAiReviewIssue.Severity.MEDIUM,
                "section": "meta_description",
                "excerpt": (article.meta_description or "")[:120],
                "explanation": "Meta description qisqa yoki umumiy ko'rinadi.",
                "suggested_correction": "Aniq foyda va kontekst qo'shing (taxminiy, faktlarni tekshiring).",
                "requires_human": True,
            }
        )
    if not (article.content or "").strip().startswith("#"):
        issues.append(
            {
                "category": "structure",
                "severity": ContentAiReviewIssue.Severity.LOW,
                "section": "body",
                "excerpt": (article.content or "")[:80],
                "explanation": "Markdown H1 (#) mavjud emas — tuzilmani ko'rib chiqing.",
                "suggested_correction": "Bitta aniq H1 qo'shing yoki sarlavhani moslashtiring.",
                "requires_human": True,
            }
        )
    return issues


def run_editorial_review(
    article: SeoArticle,
    *,
    admin_id: int | None,
) -> ContentAiJob:
    assert_mock_provider_allowed()
    mark_article_ai_jobs_stale(article)
    job = ContentAiJob.objects.create(
        article=article,
        source_revision=article.content_revision,
        operation=ContentAiJob.Operation.EDITORIAL_REVIEW,
        status=ContentAiJob.Status.RUNNING,
        provider="mock",
        model_name="mock-content-v1",
        created_by_admin_id=admin_id,
        input_payload={"locale": article.locale, "slug": article.slug},
    )
    try:
        raw_issues = _mock_review_issues(article)
        ContentAiReviewIssue.objects.bulk_create(
            [
                ContentAiReviewIssue(job=job, **item)
                for item in raw_issues
            ]
        )
        job.status = ContentAiJob.Status.COMPLETED
        job.completed_at = timezone.now()
        job.input_tokens = 120
        job.output_tokens = 80
        job.result_payload = {"issue_count": len(raw_issues), "advisory": True}
        job.save()
        article.ai_review_status = SeoArticle.AiReviewStatus.COMPLETED
        article.save(update_fields=["ai_review_status", "updated_at"])
    except Exception as exc:
        job.status = ContentAiJob.Status.FAILED
        job.error_message = str(exc)[:500]
        job.completed_at = timezone.now()
        job.save()
        raise
    return job


def resolve_review_issue(
    issue: ContentAiReviewIssue,
    *,
    action: str,
    admin_id: int | None,
) -> ContentAiReviewIssue:
    if issue.job.is_stale or issue.job.source_revision != issue.job.article.content_revision:
        raise ValidationError({"detail": "AI review eskirgan — qayta tahlil qiling."})
    mapping = {
        "accept": ContentAiReviewIssue.Resolution.ACCEPTED,
        "reject": ContentAiReviewIssue.Resolution.REJECTED,
    }
    target = mapping.get(action)
    if not target:
        raise ValidationError({"action": "accept yoki reject kerak."})
    issue.resolution_status = target
    issue.save(update_fields=["resolution_status"])
    return issue