from __future__ import annotations

import imghdr
import uuid
from pathlib import Path

from django.core.files.storage import default_storage
from django.db import transaction
from rest_framework.exceptions import ValidationError

from content_seo.models import ContentEditorialMedia, ContentEditorialMediaUsage, SeoArticle

ALLOWED_MIME = frozenset({"image/jpeg", "image/png", "image/webp", "image/gif"})
MAX_BYTES = 5 * 1024 * 1024
EDITORIAL_PREFIX = "content/editorial/"


def _reject_private_path(path: str) -> None:
    lowered = path.lower()
    if any(x in lowered for x in ("private/", "morph/", "tryon/", "ai-user/")):
        raise ValidationError("Private Morf media paths cannot be used in editorial library.")


def record_usage(*, storage_path: str, article: SeoArticle, field: str) -> None:
    path = (storage_path or "").strip()
    if not path:
        return
    _reject_private_path(path)
    media = ContentEditorialMedia.objects.filter(storage_path=path).first()
    if not media:
        return
    ContentEditorialMediaUsage.objects.get_or_create(
        media=media,
        article=article,
        field=field if field in ("cover", "body", "other") else "other",
    )


@transaction.atomic
def save_editorial_upload(
    *,
    upload_file,
    folder: str,
    admin_id: int | None,
) -> ContentEditorialMedia:
    folder = (folder or "general").strip().replace("..", "")[:64] or "general"
    original = (getattr(upload_file, "name", "") or "upload").strip()[:255]
    content = upload_file.read()
    if len(content) > MAX_BYTES:
        raise ValidationError(f"File exceeds {MAX_BYTES // (1024 * 1024)}MB limit.")
    kind = imghdr.what(None, h=content[:32])
    ext_map = {"jpeg": ".jpg", "png": ".png", "gif": ".gif", "webp": ".webp"}
    ext = ext_map.get(kind or "", Path(original).suffix.lower()[:8] or ".jpg")
    mime = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".gif": "image/gif",
        ".webp": "image/webp",
    }.get(ext, "application/octet-stream")
    if mime not in ALLOWED_MIME:
        raise ValidationError("Only JPEG, PNG, WebP and GIF images are allowed.")
    media_id = uuid.uuid4()
    storage_path = f"{EDITORIAL_PREFIX}{folder}/{media_id}{ext}"
    _reject_private_path(storage_path)
    from django.core.files.base import ContentFile

    saved = default_storage.save(storage_path, ContentFile(content))
    width, height = 0, 0
    try:
        from PIL import Image
        import io

        with Image.open(io.BytesIO(content)) as im:
            width, height = im.size
    except Exception:
        width, height = 0, 0
    return ContentEditorialMedia.objects.create(
        id=media_id,
        folder=folder,
        original_filename=original,
        storage_path=saved,
        mime_type=mime,
        byte_size=len(content),
        width=width,
        height=height,
        created_by_admin_id=admin_id,
    )


def safe_delete_media(media: ContentEditorialMedia) -> None:
    if media.usages.exists():
        raise ValidationError("Media is in use by articles — unlink or replace first.")
    path = media.storage_path
    media.delete()
    if path.startswith(EDITORIAL_PREFIX):
        try:
            default_storage.delete(path)
        except Exception:
            return


def media_absolute_url(request, media: ContentEditorialMedia) -> str:
    path = media.storage_path
    if path.startswith("http://") or path.startswith("https://"):
        return path
    if request is not None:
        return request.build_absolute_uri(path if path.startswith("/") else f"/media/{path.lstrip('/')}")
    return path