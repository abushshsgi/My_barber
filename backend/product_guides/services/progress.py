from __future__ import annotations

from django.utils import timezone

from product_guides.models import Guide, GuideCompletion, GuideFeedback, UserGuideProgress


def upsert_progress(
    *,
    user,
    guide: Guide,
    current_step_index: int,
    status: str,
    step_state: dict | None = None,
) -> UserGuideProgress:
    version = guide.published_version
    if not version:
        raise ValueError("Guide has no published version")
    sanitized = {}
    if step_state:
        for key, val in step_state.items():
            if isinstance(val, (str, int, float, bool)) or val is None:
                sanitized[str(key)] = val
    progress, _ = UserGuideProgress.objects.update_or_create(
        user=user,
        guide=guide,
        defaults={
            "version": version,
            "current_step_index": current_step_index,
            "status": status,
            "step_state": sanitized,
            "last_seen_at": timezone.now(),
        },
    )
    if status == UserGuideProgress.ProgressStatus.COMPLETED:
        GuideCompletion.objects.get_or_create(
            user=user,
            guide=guide,
            version=version,
            defaults={},
        )
    return progress


def record_feedback(
    *,
    user,
    guide: Guide,
    rating: int | None,
    comment: str,
    step_stable_id: str | None = None,
) -> GuideFeedback:
    step = None
    if step_stable_id and guide.published_version:
        step = guide.published_version.steps.filter(stable_step_id=step_stable_id).first()
    return GuideFeedback.objects.create(
        user=user,
        guide=guide,
        step=step,
        rating=rating,
        comment=(comment or "")[:500],
    )