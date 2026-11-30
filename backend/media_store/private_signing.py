"""HMAC-signed query params for private media (img src without Authorization header)."""

from __future__ import annotations

import hashlib
import hmac
import time
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

from django.conf import settings
from django.db.models import Q

from media_store.utils import normalize_media_name


def _secret() -> bytes:
    key = getattr(settings, "SECRET_KEY", "") or ""
    return key.encode("utf-8")


def private_media_ttl_seconds() -> int:
    raw = getattr(settings, "PRIVATE_MEDIA_URL_TTL_SECONDS", 3600)
    try:
        return max(60, min(int(raw), 86400))
    except (TypeError, ValueError):
        return 3600


def _grant_cache_key(*, rel: str, user_id: int) -> str:
    return f"priv_media_grant:v1:{int(user_id)}:{normalize_media_name(rel)}"


def record_private_media_grant(*, rel: str, user_id: int) -> None:
    if user_id <= 0:
        return
    try:
        from django.core.cache import cache

        cache.set(
            _grant_cache_key(rel=rel, user_id=user_id),
            1,
            timeout=private_media_ttl_seconds(),
        )
    except Exception:
        pass


def _has_private_media_grant(*, rel: str, user_id: int) -> bool:
    try:
        from django.core.cache import cache

        return bool(cache.get(_grant_cache_key(rel=rel, user_id=user_id)))
    except Exception:
        return False


def sign_private_media_query(*, rel: str, user_id: int) -> dict[str, str]:
    rel = normalize_media_name(rel)
    exp = int(time.time()) + private_media_ttl_seconds()
    msg = f"{rel}\n{int(user_id)}\n{exp}".encode("utf-8")
    sig = hmac.new(_secret(), msg, hashlib.sha256).hexdigest()[:32]
    return {"puid": str(int(user_id)), "pexp": str(exp), "pmac": sig}


def _user_holds_media(uid: int, rel: str) -> bool:
    rel = normalize_media_name(rel)
    candidates = [rel]
    if rel.endswith("_card.webp"):
        candidates.append(rel.replace("_card.webp", ".jpg", 1))

    from ai.models import AiStyleHistoryEntry, IngredientScanEntry, MorphAiGenerationEntry, TryOnTask
    from hair_advisor.models import HairScan, ProductSubmission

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


def verify_private_media_query(*, rel: str, params: dict[str, str]) -> bool:
    rel = normalize_media_name(rel)
    try:
        uid = int(params.get("puid") or 0)
        exp = int(params.get("pexp") or 0)
    except (TypeError, ValueError):
        return False
    sig = (params.get("pmac") or "").strip()
    if uid <= 0 or exp <= 0 or not sig:
        return False
    if exp < int(time.time()):
        return False
    msg = f"{rel}\n{uid}\n{exp}".encode("utf-8")
    expected = hmac.new(_secret(), msg, hashlib.sha256).hexdigest()[:32]
    if not hmac.compare_digest(expected, sig):
        return False
    if _user_holds_media(uid, rel):
        return True
    return _has_private_media_grant(rel=rel, user_id=uid)


def append_private_media_auth(url: str, *, rel: str, user_id: int) -> str:
    if not url or user_id <= 0:
        return url
    rel = normalize_media_name(rel)
    if not rel:
        return url
    parsed = urlparse(url)
    existing = parse_qs(parsed.query)
    flat = {k: (v[0] if v else "") for k, v in existing.items()}
    flat.update(sign_private_media_query(rel=rel, user_id=user_id))
    record_private_media_grant(rel=rel, user_id=user_id)
    new_query = urlencode(flat)
    return urlunparse(parsed._replace(query=new_query))


def sign_client_media_url(url: str | None, *, user_id: int) -> str | None:
    """Sign /media paths returned to authenticated clients (try-on preview, job poll)."""
    if not url:
        return url
    raw = url.strip()
    if not raw or raw.startswith("data:"):
        return url

    from media_store.serve_helpers import is_private_media_path

    parsed = urlparse(raw)
    path = parsed.path if parsed.scheme else raw
    if path.startswith("/media/"):
        rel = path[len("/media/") :]
    elif path.startswith("media/"):
        rel = path[len("media/") :]
    elif raw.startswith("/media/"):
        rel = raw[len("/media/") :]
    else:
        return url

    rel = normalize_media_name(rel.split("?", 1)[0])
    if not rel or not is_private_media_path(rel):
        return url

    base = raw.split("?", 1)[0]
    return append_private_media_auth(base, rel=rel, user_id=user_id)