"""Social Studio — async Content AI jobs for platform copy."""

from __future__ import annotations

from django.db import transaction

from content_seo.models import ContentAiJob, ContentSocialDraft, SeoArticle
from content_seo.services.content_ai.executor import enqueue_content_ai_job

SOCIAL_HUB_SLUG = "__social-studio-hub__"


def _hub_article(locale: str) -> SeoArticle:
    article, _ = SeoArticle.objects.get_or_create(
        slug=SOCIAL_HUB_SLUG,
        locale=locale,
        defaults={
            "title": "Social Studio hub",
            "content": "# Social Studio\n\nInternal reference — not public.",
            "workflow_status": SeoArticle.WorkflowStatus.DRAFT,
        },
    )
    return article


def resolve_social_source_article(draft: ContentSocialDraft) -> SeoArticle:
    if draft.linked_article_id:
        article = SeoArticle.objects.filter(pk=draft.linked_article_id).first()
        if article:
            return article
    return _hub_article(draft.locale)


SOCIAL_PLATFORM_GUIDANCE: dict[str, str] = {
    "instagram_post": "Instagram post: hook in first line, 3–5 short paragraphs, 5–10 hashtags at end, emoji sparingly.",
    "instagram_story": "Instagram Story: 2–4 very short lines, CTA swipe/link, no hashtags clutter.",
    "instagram_reels": "Instagram Reels script: spoken hook (3s), beats every 3–5s, on-screen text cues, CTA end.",
    "telegram": "Telegram channel post: clear headline, scannable bullets, one CTA, UZ tone friendly.",
    "tiktok": "TikTok script: hook 2s, trend-friendly pacing, captions as on-screen text.",
    "ad_campaign": "Paid ad: headline + primary text + CTA, no unapproved medical claims.",
    "product_announcement": "Product announcement: what's new, who benefits, CTA to app.",
    "educational": "Educational micro-post: one tip, one example, soft CTA.",
}


@transaction.atomic
def enqueue_social_draft_generation(
    draft: ContentSocialDraft,
    *,
    admin_id: int | None,
    brief: str = "",
) -> ContentAiJob:
    article = resolve_social_source_article(draft)
    guidance = SOCIAL_PLATFORM_GUIDANCE.get(draft.platform, "Platform-appropriate social copy.")
    input_payload = {
        "platform": draft.platform,
        "locale": draft.locale,
        "social_draft_id": str(draft.id),
        "brief": (brief or draft.body or draft.title or "")[:2000],
        "platform_guidance": guidance,
        "template_key": draft.template_key or "",
    }
    idem = f"social:{draft.id}:{draft.updated_at.isoformat()}"[:96]
    job = enqueue_content_ai_job(
        article,
        operation=ContentAiJob.Operation.AD_COPY,
        admin_id=admin_id,
        input_payload=input_payload,
        idempotency_key=idem,
    )
    draft.ai_job_id = job.id
    draft.workflow_status = ContentSocialDraft.WorkflowStatus.REVIEW
    draft.save(update_fields=["ai_job_id", "workflow_status", "updated_at"])
    return job


def apply_social_job_to_draft(job: ContentAiJob) -> ContentSocialDraft | None:
    draft_id = (job.input_payload or {}).get("social_draft_id")
    if not draft_id:
        return None
    try:
        draft = ContentSocialDraft.objects.get(pk=draft_id)
    except ContentSocialDraft.DoesNotExist:
        return None
    payload = job.result_payload or {}
    copy = str(payload.get("copy") or "").strip()
    variants = payload.get("variants") or []
    if not copy and variants:
        copy = str(variants[0] or "").strip()
    if not copy:
        return draft
    history = list(draft.revision_history or [])
    history.append({"title": draft.title, "body": draft.body})
    if len(history) > 20:
        history = history[-20:]
    draft.revision_history = history
    if not draft.title:
        draft.title = str(payload.get("headline") or draft.platform.replace("_", " ").title())[:200]
    draft.body = copy
    draft.ai_job_id = job.id
    draft.save(update_fields=["title", "body", "revision_history", "ai_job_id", "updated_at"])
    return draft