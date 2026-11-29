"""Re-export helpers for signing outbound media URLs."""

from __future__ import annotations

from media_store.private_signing import sign_client_media_url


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