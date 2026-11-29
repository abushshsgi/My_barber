"""Authorize access to private Morf / wallet media paths."""

from __future__ import annotations

import logging
from urllib.parse import parse_qs

from django.db.models import Q

from media_store.private_signing import verify_private_media_query
from media_store.serve_helpers import _SHARE_PREFIX, is_private_media_path
from media_store.utils import normalize_media_name

logger = logging.getLogger(__name__)


def _user_from_bearer(request) -> object | None:
    auth = (request.META.get("HTTP_AUTHORIZATION") or "").strip()
    if not auth.lower().startswith("bearer "):
        return None
    try:
        from accounts.admin_auth import AdminJWTAuthentication, AdminPrincipal
        from accounts.soft_jwt import SoftUserJWTAuthentication

        for auth_cls in (SoftUserJWTAuthentication, AdminJWTAuthentication):
            pair = auth_cls().authenticate(request)
            if not pair:
                continue
            user, _validated = pair
            if user is None:
                continue
            if isinstance(user, AdminPrincipal) or getattr(user, "is_authenticated", False):
                return user
    except Exception:
        logger.debug("Private media JWT parse failed", exc_info=True)
    return None


def _share_media_public(rel: str) -> bool:
    if not rel.startswith(_SHARE_PREFIX):
        return False
    try:
        from ai.models import MorphAiLookShare

        return MorphAiLookShare.objects.filter(
            Q(before_photo=rel) | Q(after_photo=rel)
        ).exists()
    except Exception:
        return False


def _user_owns_media_path(user, rel: str) -> bool:
    if not user or not getattr(user, "is_authenticated", False):
        return False
    try:
        from accounts.admin_auth import AdminPrincipal

        if isinstance(user, AdminPrincipal):
            return True
    except Exception:
        pass
    if getattr(user, "is_staff", False) or getattr(user, "is_superuser", False):
        return True

    from ai.models import AiStyleHistoryEntry, IngredientScanEntry, MorphAiGenerationEntry, TryOnTask
    from hair_advisor.models import HairScan, ProductSubmission

    uid = int(getattr(user, "pk", 0) or 0)
    if uid <= 0:
        return False
    rel = normalize_media_name(rel)
    candidates = [rel]
    if rel.endswith("_card.webp"):
        candidates.append(rel.replace("_card.webp", ".jpg", 1))

    for path in candidates:
        if MorphAiGenerationEntry.objects.filter(user_id=uid).filter(
            Q(before_photo=path) | Q(after_photo=path)
        ).exists():
            return True
        if TryOnTask.objects.filter(user_id=uid).filter(
            Q(input_photo=path) | Q(result_photo=path)
        ).exists():
            return True
        if AiStyleHistoryEntry.objects.filter(user_id=uid, photo=path).exists():
            return True
        if IngredientScanEntry.objects.filter(user_id=uid, photo=path).exists():
            return True
        if HairScan.objects.filter(user_id=uid, label_image=path).exists():
            return True
        if ProductSubmission.objects.filter(user_id=uid).filter(
            Q(front_image=path)
            | Q(back_image=path)
            | Q(ingredient_label_image=path)
            | Q(barcode_image=path)
        ).exists():
            return True
    return False


def authorize_private_media_request(request, rel: str) -> bool:
    """Return True when the caller may read this private media object."""
    rel = normalize_media_name(rel)
    if not rel or not is_private_media_path(rel):
        return True

    if rel.startswith(_SHARE_PREFIX):
        return _share_media_public(rel)

    params = parse_qs(request.META.get("QUERY_STRING") or "")
    flat = {k: (v[0] if v else "") for k, v in params.items()}
    if verify_private_media_query(rel=rel, params=flat):
        return True

    user = getattr(request, "user", None)
    if user is not None and getattr(user, "is_authenticated", False):
        if _user_owns_media_path(user, rel):
            return True

    user = _user_from_bearer(request)
    if user is not None and _user_owns_media_path(user, rel):
        return True

    return False
