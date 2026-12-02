"""Admin AI Control Center API."""

from __future__ import annotations

from decimal import Decimal

from django.conf import settings as django_settings
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response

from accounts.permissions import IsAdmin
from ai.models import MorphAiSettings
from ai.morph_ops import build_budget_status, build_errors_analytics, get_settings_payload, update_settings
from ai.platform.constants import AI_FEATURES
from ai.platform.models import AiFeatureBudget, AiGenerationAuditLog, AiPromptTemplate, AiPromptVersion, AiProviderModel
from ai.platform.runtime import ensure_default_registry, monitoring_summary, resolve_prompt_override, resolve_provider_model
from ai.unthrottled import UnthrottledAPIView
from control_panel.platform_analytics import resolve_range


class AdminAiControlOverviewView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        ensure_default_registry()
        start, end = resolve_range(request.query_params.get("start"), request.query_params.get("end"))
        gemini_key = bool(getattr(django_settings, "GEMINI_API_KEY", "") or "")
        runware_key = bool(getattr(django_settings, "RUNWARE_API_KEY", "") or "")
        return Response(
            {
                "monitoring": monitoring_summary(start=start, end=end),
                "budget": build_budget_status(
                    request.query_params.get("start"),
                    request.query_params.get("end"),
                ),
                "errors": build_errors_analytics(
                    request.query_params.get("start"),
                    request.query_params.get("end"),
                    limit=20,
                ),
                "features": list(AI_FEATURES),
                "providers": {
                    "gemini": {
                        "configured": gemini_key,
                        "chat_model": getattr(django_settings, "GEMINI_CHAT_MODEL", "") or "",
                        "content_model": getattr(django_settings, "CONTENT_AI_MODEL", "")
                        or getattr(django_settings, "GEMINI_MODEL", "")
                        or "",
                    },
                    "runware": {
                        "configured": runware_key,
                        "tryon_model": getattr(django_settings, "RUNWARE_TRYON_MODEL", "") or "",
                    },
                },
            }
        )


class AdminAiControlModelsView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        ensure_default_registry()
        rows = AiProviderModel.objects.all()
        return Response(
            [
                {
                    "id": r.id,
                    "provider": r.provider,
                    "model_id": r.model_id,
                    "display_name": r.display_name,
                    "capabilities": r.capabilities,
                    "supported_features": r.supported_features,
                    "is_active": r.is_active,
                    "notes": r.notes,
                }
                for r in rows
            ]
        )

    def patch(self, request):
        data = request.data or {}
        model_id = str(data.get("model_id") or "").strip()
        if not model_id:
            return Response({"detail": "model_id kerak"}, status=status.HTTP_400_BAD_REQUEST)
        row = AiProviderModel.objects.filter(model_id=model_id).first()
        if not row:
            return Response({"detail": "Model topilmadi"}, status=status.HTTP_404_NOT_FOUND)
        if "is_active" in data:
            row.is_active = bool(data["is_active"])
        if "display_name" in data:
            row.display_name = str(data["display_name"])[:160]
        if "notes" in data:
            row.notes = str(data["notes"])
        row.save()
        return Response({"ok": True})


class AdminAiControlPromptsView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        templates = AiPromptTemplate.objects.prefetch_related("versions").all()
        out = []
        for t in templates:
            out.append(
                {
                    "id": t.id,
                    "feature_key": t.feature_key,
                    "slug": t.slug,
                    "title": t.title,
                    "description": t.description,
                    "ab_enabled": t.ab_enabled,
                    "ab_traffic_percent_b": t.ab_traffic_percent_b,
                    "active_version_id": t.active_version_id,
                    "ab_version_b_id": t.ab_version_b_id,
                    "versions_count": t.versions.count(),
                    "updated_at": t.updated_at.isoformat() if t.updated_at else None,
                }
            )
        return Response(out)

    def post(self, request):
        data = request.data or {}
        feature_key = str(data.get("feature_key") or "").strip()
        slug = str(data.get("slug") or "").strip()
        title = str(data.get("title") or slug or feature_key).strip()[:160]
        body = str(data.get("body") or "").strip()
        if not feature_key or not slug:
            return Response({"detail": "feature_key va slug kerak"}, status=status.HTTP_400_BAD_REQUEST)
        from django.db.models import Max

        with transaction.atomic():
            tmpl, _ = AiPromptTemplate.objects.get_or_create(
                feature_key=feature_key,
                slug=slug,
                defaults={"title": title, "description": data.get("description") or ""},
            )
            next_ver = (AiPromptVersion.objects.filter(template=tmpl).aggregate(m=Max("version"))["m"] or 0) + 1
            ver = AiPromptVersion.objects.create(
                template=tmpl,
                version=next_ver,
                body=body,
                change_notes=str(data.get("change_notes") or ""),
                created_by_admin_id=getattr(request.user, "id", None),
                is_active=True,
            )
            AiPromptVersion.objects.filter(template=tmpl).exclude(pk=ver.pk).update(is_active=False)
            tmpl.active_version = ver
            tmpl.save(update_fields=["active_version", "updated_at"])
        return Response({"template_id": tmpl.id, "version_id": ver.id}, status=status.HTTP_201_CREATED)


class AdminAiControlPromptVersionView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request, template_id: int):
        tmpl = AiPromptTemplate.objects.filter(pk=template_id).first()
        if not tmpl:
            return Response({"detail": "Not found"}, status=status.HTTP_404_NOT_FOUND)
        versions = list(
            tmpl.versions.order_by("-version").values(
                "id",
                "version",
                "body",
                "change_notes",
                "is_active",
                "created_at",
            )
        )
        return Response({"template_id": tmpl.id, "versions": versions})

    def post(self, request, template_id: int):
        action = str((request.data or {}).get("action") or "").strip()
        tmpl = AiPromptTemplate.objects.filter(pk=template_id).first()
        if not tmpl:
            return Response({"detail": "Not found"}, status=status.HTTP_404_NOT_FOUND)
        version_id = (request.data or {}).get("version_id")
        if action == "activate" and version_id:
            ver = AiPromptVersion.objects.filter(pk=version_id, template=tmpl).first()
            if not ver:
                return Response({"detail": "Version topilmadi"}, status=status.HTTP_404_NOT_FOUND)
            with transaction.atomic():
                AiPromptVersion.objects.filter(template=tmpl).update(is_active=False)
                ver.is_active = True
                ver.save(update_fields=["is_active"])
                tmpl.active_version = ver
                tmpl.save(update_fields=["active_version", "updated_at"])
            return Response({"ok": True, "active_version_id": ver.id})
        if action == "rollback" and version_id:
            ver = AiPromptVersion.objects.filter(pk=version_id, template=tmpl).first()
            if not ver:
                return Response({"detail": "Version topilmadi"}, status=status.HTTP_404_NOT_FOUND)
            with transaction.atomic():
                AiPromptVersion.objects.filter(template=tmpl).update(is_active=False)
                ver.is_active = True
                ver.save(update_fields=["is_active"])
                tmpl.active_version = ver
                tmpl.save(update_fields=["active_version", "updated_at"])
            return Response({"ok": True, "rolled_back_to": ver.id})
        if action == "set_ab":
            tmpl.ab_enabled = bool((request.data or {}).get("ab_enabled"))
            tmpl.ab_traffic_percent_b = int((request.data or {}).get("ab_traffic_percent_b") or 50)
            b_id = (request.data or {}).get("ab_version_b_id")
            if b_id:
                tmpl.ab_version_b_id = int(b_id)
            tmpl.save()
            return Response({"ok": True})
        if action == "create_version":
            from django.db.models import Max

            body = str((request.data or {}).get("body") or "").strip()
            notes = str((request.data or {}).get("change_notes") or "")
            next_ver = (AiPromptVersion.objects.filter(template=tmpl).aggregate(m=Max("version"))["m"] or 0) + 1
            with transaction.atomic():
                ver = AiPromptVersion.objects.create(
                    template=tmpl,
                    version=next_ver,
                    body=body,
                    change_notes=notes,
                    created_by_admin_id=getattr(request.user, "id", None),
                    is_active=False,
                )
            return Response({"ok": True, "version_id": ver.id, "version": ver.version}, status=status.HTTP_201_CREATED)
        if action == "patch_template":
            data = request.data or {}
            if "title" in data:
                tmpl.title = str(data["title"])[:160]
            if "description" in data:
                tmpl.description = str(data["description"])[:2000]
            tmpl.save()
            return Response({"ok": True})
        return Response({"detail": "Unknown action"}, status=status.HTTP_400_BAD_REQUEST)


class AdminAiControlFeaturesView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response(get_settings_payload())

    def patch(self, request):
        return Response(update_settings(request.data or {}))


class AdminAiControlBudgetsView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        rows = AiFeatureBudget.objects.all()
        return Response(
            [
                {
                    "feature_key": r.feature_key,
                    "daily_budget_usd": str(r.daily_budget_usd),
                    "budget_enforce": r.budget_enforce,
                    "max_concurrent": r.max_concurrent,
                }
                for r in rows
            ]
        )

    def patch(self, request):
        data = request.data or {}
        feature_key = str(data.get("feature_key") or "").strip()
        if feature_key not in AI_FEATURES:
            return Response({"detail": "feature_key noto'g'ri"}, status=status.HTTP_400_BAD_REQUEST)
        row, _ = AiFeatureBudget.objects.get_or_create(feature_key=feature_key)
        if "daily_budget_usd" in data:
            row.daily_budget_usd = Decimal(str(data["daily_budget_usd"]))
        if "budget_enforce" in data:
            row.budget_enforce = bool(data["budget_enforce"])
        if "max_concurrent" in data:
            row.max_concurrent = max(0, int(data["max_concurrent"]))
        row.save()
        return Response({"ok": True})


class AdminAiControlLogsView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        limit = min(200, max(1, int(request.query_params.get("limit") or 50)))
        feature = request.query_params.get("feature") or ""
        qs = AiGenerationAuditLog.objects.all()
        if feature:
            qs = qs.filter(feature_key=feature)
        rows = qs.order_by("-created_at")[:limit]
        return Response(
            [
                {
                    "id": r.id,
                    "feature_key": r.feature_key,
                    "provider": r.provider,
                    "model_id": r.model_id,
                    "status": r.status,
                    "latency_ms": r.latency_ms,
                    "cost_usd": str(r.cost_usd),
                    "ab_variant": r.ab_variant,
                    "prompt_version_id": r.prompt_version_id,
                    "request_summary": r.request_summary[:500],
                    "response_summary": r.response_summary[:500],
                    "error_redacted": r.error_redacted,
                    "created_at": r.created_at.isoformat(),
                }
                for r in rows
            ]
        )


class AdminAiControlResolveSmokeView(UnthrottledAPIView):
    """Admin-only smoke: shows resolved model/prompt without calling paid APIs."""

    permission_classes = [IsAdmin]

    def get(self, request):
        feature = str(request.query_params.get("feature") or "tryon")
        override, variant, vid = resolve_prompt_override(feature)
        return Response(
            {
                "feature": feature,
                "resolved_model": resolve_provider_model(feature),
                "prompt_override_preview": override[:240],
                "ab_variant": variant,
                "prompt_version_id": vid,
            }
        )