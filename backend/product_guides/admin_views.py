from django.db import transaction
from rest_framework import status
from rest_framework.response import Response
from ai.unthrottled import UnthrottledAPIView

from accounts.admin_auth import AdminPrincipal
from product_guides.audit import record_guide_audit
from product_guides.models import (
    Guide,
    GuideStep,
    GuideStepTranslation,
    GuideTranslation,
    GuideVersion,
    UserGuideProgress,
)
from product_guides.permissions import RequireGuidesCapability


class AdminGuideListView(UnthrottledAPIView):
    permission_classes = [RequireGuidesCapability]

    def get(self, request):
        rows = Guide.objects.all().order_by("audience", "sort_order", "stable_id")
        payload = []
        for g in rows:
            completions = UserGuideProgress.objects.filter(
                guide=g,
                status=UserGuideProgress.ProgressStatus.COMPLETED,
            ).count()
            in_progress = UserGuideProgress.objects.filter(
                guide=g,
                status=UserGuideProgress.ProgressStatus.IN_PROGRESS,
            ).count()
            payload.append(
                {
                    "id": str(g.id),
                    "stable_id": g.stable_id,
                    "audience": g.audience,
                    "category": g.category,
                    "status": g.status,
                    "is_enabled": g.is_enabled,
                    "published_version": g.published_version.version_number if g.published_version else None,
                    "completions": completions,
                    "in_progress": in_progress,
                }
            )
        return Response({"guides": payload})


class AdminGuideDetailView(UnthrottledAPIView):
    permission_classes = [RequireGuidesCapability]

    def get(self, request, guide_id):
        guide = Guide.objects.filter(id=guide_id).first()
        if not guide:
            return Response({"detail": "Not found"}, status=status.HTTP_404_NOT_FOUND)
        versions = []
        for ver in guide.versions.order_by("-version_number"):
            versions.append(
                {
                    "id": str(ver.id),
                    "version_number": ver.version_number,
                    "notes": ver.notes,
                    "steps_count": ver.steps.count(),
                    "created_at": ver.created_at.isoformat(),
                }
            )
        return Response(
            {
                "id": str(guide.id),
                "stable_id": guide.stable_id,
                "audience": guide.audience,
                "category": guide.category,
                "route_patterns": guide.route_patterns,
                "role_visibility": guide.role_visibility,
                "sort_order": guide.sort_order,
                "is_enabled": guide.is_enabled,
                "status": guide.status,
                "versions": versions,
                "published_version": guide.published_version.version_number if guide.published_version else None,
            }
        )


class AdminGuidePublishView(UnthrottledAPIView):
    permission_classes = [RequireGuidesCapability]

    @transaction.atomic
    def post(self, request, guide_id):
        guide = Guide.objects.select_for_update().filter(id=guide_id).first()
        if not guide:
            return Response({"detail": "Not found"}, status=status.HTTP_404_NOT_FOUND)
        version_id = request.data.get("version_id")
        version = guide.versions.filter(id=version_id).first() if version_id else guide.versions.order_by("-version_number").first()
        if not version:
            return Response({"detail": "No version"}, status=status.HTTP_400_BAD_REQUEST)
        guide.published_version = version
        guide.status = Guide.Status.PUBLISHED
        guide.save(update_fields=["published_version", "status", "updated_at"])
        admin_id = None
        if isinstance(request.user, AdminPrincipal):
            admin_id = request.user.admin_account.id
        record_guide_audit(
            action="publish",
            guide=guide,
            actor_admin_id=admin_id,
            payload={"version_number": version.version_number},
        )
        return Response({"published_version": version.version_number, "status": guide.status})


class AdminGuideUpsertView(UnthrottledAPIView):
    """Create or update guide metadata and draft version from JSON payload."""

    permission_classes = [RequireGuidesCapability]

    @transaction.atomic
    def post(self, request):
        payload = request.data or {}
        stable_id = (payload.get("stable_id") or "").strip()
        if not stable_id:
            return Response({"detail": "stable_id required"}, status=status.HTTP_400_BAD_REQUEST)
        guide, created = Guide.objects.get_or_create(
            stable_id=stable_id,
            defaults={
                "audience": payload.get("audience", Guide.Audience.USER),
                "category": payload.get("category", ""),
                "route_patterns": payload.get("route_patterns", []),
                "role_visibility": payload.get("role_visibility", []),
                "sort_order": payload.get("sort_order", 0),
            },
        )
        if not created:
            for field in ("audience", "category", "route_patterns", "role_visibility", "sort_order", "is_enabled"):
                if field in payload:
                    setattr(guide, field, payload[field])
            guide.save()
        last_ver = guide.versions.order_by("-version_number").first()
        next_num = (last_ver.version_number + 1) if last_ver else 1
        version = GuideVersion.objects.create(guide=guide, version_number=next_num, notes=payload.get("notes", ""))
        translations = payload.get("translations") or {}
        for locale, block in translations.items():
            GuideTranslation.objects.create(
                version=version,
                locale=locale,
                title=block.get("title", stable_id),
                description=block.get("description", ""),
                completion_message=block.get("completion_message", ""),
            )
        for idx, step in enumerate(payload.get("steps") or []):
            gs = GuideStep.objects.create(
                version=version,
                stable_step_id=step["stable_step_id"],
                sort_order=step.get("sort_order", idx),
                step_kind=step.get("step_kind", GuideStep.StepKind.TOOLTIP),
                target_id=step.get("target_id", ""),
                route_path=step.get("route_path", ""),
                allow_skip=step.get("allow_skip", True),
                meta=step.get("meta") or {},
            )
            for locale, block in (step.get("translations") or {}).items():
                GuideStepTranslation.objects.create(
                    step=gs,
                    locale=locale,
                    title=block.get("title", ""),
                    body=block.get("body", ""),
                    primary_cta=block.get("primary_cta", ""),
                    secondary_cta=block.get("secondary_cta", ""),
                )
        admin_id = None
        if isinstance(request.user, AdminPrincipal):
            admin_id = request.user.admin_account.id
        record_guide_audit(action="upsert", guide=guide, actor_admin_id=admin_id, payload={"version": next_num})
        return Response({"id": str(guide.id), "version_number": next_num}, status=status.HTTP_201_CREATED)