from __future__ import annotations

from rest_framework.exceptions import ValidationError

from content_seo.models import ContentAiJob, SeoArticle
from content_seo.services.article_service import update_article


def apply_job_result(
    job: ContentAiJob,
    *,
    admin_id: int | None,
    fields: list[str] | None = None,
) -> SeoArticle:
    article = job.article
    if job.is_stale or job.source_revision != article.content_revision:
        raise ValidationError({"detail": "AI natijasi eskirgan — qayta generatsiya qiling."})
    if job.status != ContentAiJob.Status.COMPLETED:
        raise ValidationError({"detail": "Faqat tugagan job qo'llanadi."})

    result = job.result_payload or {}
    allowed = fields or [
        "title",
        "seo_title",
        "meta_description",
        "excerpt",
        "content",
    ]
    patch: dict = {}
    if "headline" in result and isinstance(result.get("headline"), str):
        patch["title"] = result["headline"]
    if "description" in result and isinstance(result.get("description"), str):
        patch["meta_description"] = result["description"]
    for key in allowed:
        if key in result and isinstance(result.get(key), str):
            patch[key] = result[key]
    if not patch:
        outline = result.get("outline")
        if isinstance(outline, list) and "content" in allowed:
            lines = [f"# {article.title}"]
            for item in outline:
                if isinstance(item, dict):
                    lines.append(f"## {item.get('heading', '')}")
                    if item.get("summary"):
                        lines.append(str(item["summary"]))
            patch["content"] = "\n\n".join(lines)

    if not patch:
        raise ValidationError({"detail": "Qo'llash uchun mos maydon topilmadi."})
    return update_article(
        article,
        patch,
        expected_revision=article.content_revision,
        admin_id=admin_id,
    )