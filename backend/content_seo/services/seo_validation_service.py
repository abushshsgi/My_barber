from __future__ import annotations

from django.db import transaction

from content_seo.models import SeoArticle, SeoValidationIssue, SeoValidationRun
from content_seo.seo_validation import validate_seo_article


def build_summary(article: SeoArticle) -> dict:
    checks = validate_seo_article(article)
    errors = sum(1 for c in checks if c.kind == "error")
    warnings = sum(1 for c in checks if c.kind == "warning")
    score = max(0, min(100, 100 - errors * 12 - warnings * 4))
    return {
        "errors": errors,
        "warnings": warnings,
        "passed": errors == 0,
        "readiness_score": score,
        "checks": [
            {
                "code": c.code,
                "kind": c.kind,
                "message": c.message,
                "section": c.section,
                "excerpt": c.excerpt,
            }
            for c in checks
        ],
    }


@transaction.atomic
def persist_validation_run(article: SeoArticle) -> SeoValidationRun:
    checks = validate_seo_article(article)
    errors = sum(1 for c in checks if c.kind == "error")
    warnings = sum(1 for c in checks if c.kind == "warning")
    run = SeoValidationRun.objects.create(
        article=article,
        article_content_revision=article.content_revision,
        error_count=errors,
        warning_count=warnings,
        passed=errors == 0,
    )
    SeoValidationIssue.objects.bulk_create(
        [
            SeoValidationIssue(
                run=run,
                code=c.code,
                kind=c.kind,
                message=c.message,
                section=c.section or "",
                excerpt=c.excerpt or "",
            )
            for c in checks
            if c.kind != "not_checked"
        ]
    )
    return run


def latest_run_for_article(article: SeoArticle) -> SeoValidationRun | None:
    return (
        SeoValidationRun.objects.filter(article=article)
        .prefetch_related("issues")
        .order_by("-created_at")
        .first()
    )