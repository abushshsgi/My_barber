from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from ai.unthrottled import UnthrottledAPIView

from accounts.customer_permissions import IsAuthenticatedCustomer
from product_guides.models import Guide, UserGuideProgress
from product_guides.serializers import (
    GuideFeedbackWriteSerializer,
    GuideListQuerySerializer,
    GuideProgressWriteSerializer,
)
from product_guides.services.catalog import (
    active_announcements,
    guides_for_context,
    serialize_guide_detail,
    serialize_guide_summary,
)
from product_guides.services.progress import record_feedback, upsert_progress


class ProductGuideListView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def get(self, request):
        ser = GuideListQuerySerializer(data=request.query_params)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        guides = guides_for_context(
            audience=data["audience"],
            locale=data["locale"],
            route_path=data.get("route") or "/",
        )
        return Response({"guides": [serialize_guide_summary(g, data["locale"]) for g in guides]})


class ProductGuideHelpCenterView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def get(self, request):
        ser = GuideListQuerySerializer(data=request.query_params)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        qs = Guide.objects.filter(
            audience=data["audience"],
            is_enabled=True,
            status=Guide.Status.PUBLISHED,
            published_version__isnull=False,
        ).order_by("category", "sort_order")
        by_category: dict[str, list] = {}
        for guide in qs:
            by_category.setdefault(guide.category or "general", []).append(
                serialize_guide_summary(guide, data["locale"])
            )
        return Response(
            {
                "categories": [
                    {"id": key, "guides": items} for key, items in sorted(by_category.items())
                ],
                "announcements": active_announcements(audience=data["audience"], locale=data["locale"]),
            }
        )


class ProductGuideDetailView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def get(self, request, stable_id: str):
        locale = request.query_params.get("locale", "uz")
        guide = Guide.objects.filter(
            stable_id=stable_id,
            is_enabled=True,
            status=Guide.Status.PUBLISHED,
            published_version__isnull=False,
        ).first()
        if not guide:
            return Response({"detail": "Not found"}, status=status.HTTP_404_NOT_FOUND)
        return Response(serialize_guide_detail(guide, locale))


class ProductGuideMyProgressView(UnthrottledAPIView):
    permission_classes = [IsAuthenticated, IsAuthenticatedCustomer]

    def get(self, request):
        locale = request.query_params.get("locale", "uz")
        rows = UserGuideProgress.objects.filter(user=request.user).select_related("guide", "version")
        payload = []
        for row in rows:
            payload.append(
                {
                    "stable_id": row.guide.stable_id,
                    "status": row.status,
                    "current_step_index": row.current_step_index,
                    "version_number": row.version.version_number,
                    "last_seen_at": row.last_seen_at.isoformat(),
                    "title": serialize_guide_summary(row.guide, locale).get("title", ""),
                }
            )
        return Response({"progress": payload})


class ProductGuideProgressView(UnthrottledAPIView):
    permission_classes = [IsAuthenticated, IsAuthenticatedCustomer]

    def post(self, request, stable_id: str):
        guide = Guide.objects.filter(stable_id=stable_id, is_enabled=True).first()
        if not guide or not guide.published_version:
            return Response({"detail": "Not found"}, status=status.HTTP_404_NOT_FOUND)
        ser = GuideProgressWriteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        progress = upsert_progress(user=request.user, guide=guide, **ser.validated_data)
        return Response(
            {
                "stable_id": guide.stable_id,
                "status": progress.status,
                "current_step_index": progress.current_step_index,
            }
        )


class ProductGuideFeedbackView(UnthrottledAPIView):
    permission_classes = [IsAuthenticated, IsAuthenticatedCustomer]

    def post(self, request, stable_id: str):
        guide = Guide.objects.filter(stable_id=stable_id).first()
        if not guide:
            return Response({"detail": "Not found"}, status=status.HTTP_404_NOT_FOUND)
        ser = GuideFeedbackWriteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        fb = record_feedback(user=request.user, guide=guide, **ser.validated_data)
        return Response({"id": str(fb.id)}, status=status.HTTP_201_CREATED)


class ProductGuideAnnouncementsView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def get(self, request):
        audience = request.query_params.get("audience", Guide.Audience.USER)
        locale = request.query_params.get("locale", "uz")
        return Response({"announcements": active_announcements(audience=audience, locale=locale)})