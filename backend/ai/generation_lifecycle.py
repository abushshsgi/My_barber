"""Morf AI generation favorites and safe deletion."""

from __future__ import annotations

import logging

from django.db.models import Q
from django.utils import timezone

from media_store.utils import delete_media, normalize_media_name

logger = logging.getLogger(__name__)


def media_reference_count(rel: str, *, exclude_generation_id: int | None = None) -> int:
    rel = normalize_media_name(rel)
    if not rel:
        return 0
    from ai.models import AiStyleHistoryEntry, MorphAiGenerationEntry, MorphAiLookShare, TryOnTask

    qs = MorphAiGenerationEntry.objects.filter(Q(before_photo=rel) | Q(after_photo=rel))
    if exclude_generation_id is not None:
        qs = qs.exclude(pk=exclude_generation_id)
    n = qs.count()
    n += MorphAiLookShare.objects.filter(Q(before_photo=rel) | Q(after_photo=rel)).count()
    n += TryOnTask.objects.filter(Q(input_photo=rel) | Q(result_photo=rel)).count()
    n += AiStyleHistoryEntry.objects.filter(photo=rel).count()
    return int(n)


def delete_generation_media_files(entry) -> None:
    for field in (entry.before_photo, entry.after_photo):
        rel = normalize_media_name(getattr(field, "name", None) or "")
        if not rel or media_reference_count(rel, exclude_generation_id=entry.pk) > 0:
            continue
        delete_media(rel)
        try:
            field.delete(save=False)
        except Exception:
            logger.exception("field delete rel=%s", rel)


def delete_generation_for_user(*, user, generation_id: int) -> bool:
    from ai.models import MorphAiGenerationEntry

    entry = MorphAiGenerationEntry.objects.filter(pk=generation_id, user=user).first()
    if not entry:
        return False
    delete_generation_media_files(entry)
    entry.delete()
    return True


def set_generation_favorite(*, user, generation_id: int, is_favorite: bool):
    from ai.models import MorphAiGenerationEntry

    entry = MorphAiGenerationEntry.objects.filter(pk=generation_id, user=user).first()
    if not entry:
        return None
    flag = bool(is_favorite)
    if bool(entry.is_favorite) == flag:
        return entry
    entry.is_favorite = flag
    entry.favorited_at = timezone.now() if flag else None
    entry.save(update_fields=["is_favorite", "favorited_at"])
    return entry