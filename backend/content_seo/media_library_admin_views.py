from __future__ import annotations

from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from accounts.content_roles import CONTENT_EDIT, CONTENT_VIEW
from accounts.permissions import IsAdmin
from ai.views import UnthrottledAPIView
from content_seo.authz import assert_content_capability
from content_seo.models import ContentEditorialMedia
from content_seo.permissions import RequireContentCapability
from content_seo.services.media_library import (
    media_absolute_url,
    safe_delete_media,
    save_editorial_upload,
)


def _admin_id(request) -> int | None:
    admin = getattr(request, "user", None)
    return getattr(admin, "admin_id", None) or getattr(admin, "id", None)


def _serialize_media(request, row: ContentEditorialMedia) -> dict:
    return {
        "id": str(row.id),
        "folder": row.folder,
        "original_filename": row.original_filename,
        "storage_path": row.storage_path,
        "url": media_absolute_url(request, row),
        "mime_type": row.mime_type,
        "byte_size": row.byte_size,
        "width": row.width,
        "height": row.height,
        "alt_text": row.alt_text,
        "caption": row.caption,
        "copyright_notice": row.copyright_notice,
        "license": row.license,
        "is_archived": row.is_archived,
        "usage_count": row.usages.count(),
        "created_at": row.created_at.isoformat(),
        "updated_at": row.updated_at.isoformat(),
    }


class AdminContentMediaListView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW
    parser_classes = [MultiPartParser, FormParser]

    def get(self, request):
        folder = (request.query_params.get("folder") or "").strip()
        q = (request.query_params.get("q") or "").strip()
        archived = request.query_params.get("archived") == "1"
        qs = ContentEditorialMedia.objects.filter(is_archived=archived).order_by("-created_at")
        if folder:
            qs = qs.filter(folder=folder)
        if q:
            qs = qs.filter(original_filename__icontains=q) | qs.filter(alt_text__icontains=q)
        page = max(1, int(request.query_params.get("page") or 1))
        page_size = min(60, max(1, int(request.query_params.get("page_size") or 24)))
        offset = (page - 1) * page_size
        total = qs.count()
        rows = qs[offset : offset + page_size]
        folders = list(
            ContentEditorialMedia.objects.filter(is_archived=archived)
            .values_list("folder", flat=True)
            .distinct()
            .order_by("folder")
        )
        return Response(
            {
                "count": total,
                "page": page,
                "page_size": page_size,
                "folders": folders,
                "results": [_serialize_media(request, row) for row in rows],
            }
        )

    def post(self, request):
        assert_content_capability(request, CONTENT_EDIT)
        upload = request.FILES.get("file")
        if not upload:
            raise ValidationError({"file": "Image file required."})
        row = save_editorial_upload(
            upload_file=upload,
            folder=(request.data.get("folder") or "general").strip(),
            admin_id=_admin_id(request),
        )
        if request.data.get("alt_text"):
            row.alt_text = str(request.data.get("alt_text"))[:240]
            row.save(update_fields=["alt_text", "updated_at"])
        return Response(_serialize_media(request, row), status=status.HTTP_201_CREATED)


class AdminContentMediaDetailView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW

    def get_object(self, media_id: str) -> ContentEditorialMedia:
        try:
            return ContentEditorialMedia.objects.get(pk=media_id)
        except ContentEditorialMedia.DoesNotExist as exc:
            raise NotFound() from exc

    def get(self, request, media_id: str):
        return Response(_serialize_media(request, self.get_object(media_id)))

    def patch(self, request, media_id: str):
        assert_content_capability(request, CONTENT_EDIT)
        media = self.get_object(media_id)
        for field in (
            "alt_text",
            "caption",
            "copyright_notice",
            "license",
            "folder",
            "is_archived",
        ):
            if field in request.data:
                setattr(media, field, request.data[field])
        media.save()
        return Response(_serialize_media(request, media))

    def delete(self, request, media_id: str):
        assert_content_capability(request, CONTENT_EDIT)
        media = self.get_object(media_id)
        try:
            safe_delete_media(media)
        except ValidationError as exc:
            raise ValidationError(str(exc)) from exc
        return Response(status=status.HTTP_204_NO_CONTENT)