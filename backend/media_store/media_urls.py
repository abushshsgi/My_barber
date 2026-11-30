"""Re-export helpers for signing outbound media URLs."""

from __future__ import annotations

from media_store.private_signing import append_private_media_auth, sign_client_media_url


def sign_tryon_payload_urls(payload: dict, *, user_id: int) -> dict:
    out = dict(payload)
    if "preview_image" in out:
        out["preview_image"] = sign_client_media_url(out.get("preview_image"), user_id=user_id)
    views = out.get("views")
    if isinstance(views, dict):
        out["views"] = {
            k: sign_client_media_url(v, user_id=user_id) for k, v in views.items()
        }
    return out


def sign_authenticated_field_url(request, field) -> str | None:
    if not field:
        return None
    from media_store.utils import media_field_exists

    if not media_field_exists(field):
        return None
    url = field.url
    if request is not None:
        url = request.build_absolute_uri(url)
    user = getattr(request, "user", None) if request else None
    if not user or not getattr(user, "is_authenticated", False):
        return url
    name = getattr(field, "name", None)
    if not name:
        return sign_client_media_url(url, user_id=int(user.pk))
    return append_private_media_auth(url, rel=name, user_id=int(user.pk))