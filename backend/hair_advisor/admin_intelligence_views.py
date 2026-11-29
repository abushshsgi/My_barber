"""Admin APIs for ingredient KB, unknown tokens, and analysis operations."""

from __future__ import annotations

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.response import Response

from accounts.permissions import IsAdmin
from ai.models import AiGenerationUsage
from ai.unthrottled import UnthrottledAPIView
from control_panel.models import AuditLog
from hair_advisor.models import HairAnalysis, HairScan, Ingredient, UnknownIngredientOccurrence


def _audit_admin(request, action: str, target_type: str, target_id: str, target_name: str = "", after=None):
    admin = getattr(request, "user", None)
    admin_id = getattr(admin, "pk", None)
    if not admin_id:
        return
    AuditLog.objects.create(
        admin_id=admin_id,
        action=action,
        target_type=target_type,
        target_id=str(target_id),
        target_name=target_name[:255],
        after_json=after or {},
        ip=(request.META.get("REMOTE_ADDR") or "")[:64],
        user_agent=(request.META.get("HTTP_USER_AGENT") or "")[:255],
    )


class AdminIngredientListView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        qs = Ingredient.objects.all().order_by("inci_name")
        if q:
            qs = qs.filter(
                Q(inci_name__icontains=q)
                | Q(normalized_name__icontains=q)
                | Q(synonyms__icontains=q)
            )
        limit = min(int(request.query_params.get("limit") or 50), 200)
        rows = [
            {
                "id": ing.pk,
                "inci_name": ing.inci_name,
                "normalized_name": ing.normalized_name,
                "synonyms": ing.synonyms or [],
                "multilingual_names": ing.multilingual_names or {},
                "ingredient_functions": ing.ingredient_functions or [],
                "evidence_status": ing.evidence_status,
                "data_quality_status": ing.data_quality_status,
                "source_verified_at": ing.source_verified_at.isoformat() if ing.source_verified_at else None,
            }
            for ing in qs[:limit]
        ]
        return Response({"count": qs.count(), "results": rows})


class AdminIngredientDetailView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request, ingredient_id: int):
        ing = Ingredient.objects.filter(pk=ingredient_id).first()
        if ing is None:
            return Response({"detail": "Topilmadi."}, status=404)
        return Response(
            {
                "id": ing.pk,
                "inci_name": ing.inci_name,
                "normalized_name": ing.normalized_name,
                "synonyms": ing.synonyms or [],
                "multilingual_names": ing.multilingual_names or {},
                "ingredient_functions": ing.ingredient_functions or [],
                "description": ing.description,
                "evidence_status": ing.evidence_status,
                "data_quality_status": ing.data_quality_status,
                "source_verified_at": ing.source_verified_at.isoformat() if ing.source_verified_at else None,
            }
        )

    @transaction.atomic
    def patch(self, request, ingredient_id: int):
        ing = Ingredient.objects.filter(pk=ingredient_id).select_for_update().first()
        if ing is None:
            return Response({"detail": "Topilmadi."}, status=404)
        before = {"inci_name": ing.inci_name, "synonyms": ing.synonyms}
        data = request.data if isinstance(request.data, dict) else {}
        for field in (
            "inci_name",
            "normalized_name",
            "description",
            "evidence_status",
            "data_quality_status",
        ):
            if field in data:
                setattr(ing, field, str(data[field])[:500])
        if "synonyms" in data and isinstance(data["synonyms"], list):
            ing.synonyms = [str(x)[:200] for x in data["synonyms"] if str(x).strip()][:40]
        if "multilingual_names" in data and isinstance(data["multilingual_names"], dict):
            ing.multilingual_names = {
                str(k)[:8]: str(v)[:200] for k, v in data["multilingual_names"].items()
            }
        if "ingredient_functions" in data and isinstance(data["ingredient_functions"], list):
            ing.ingredient_functions = [str(x)[:80] for x in data["ingredient_functions"]][:20]
        if data.get("mark_verified"):
            ing.source_verified_at = timezone.now()
        ing.save()
        _audit_admin(
            request,
            "hair_advisor.ingredient_update",
            "ingredient",
            str(ing.pk),
            ing.inci_name,
            after={"before": before, "after_inci": ing.inci_name},
        )
        return Response({"ok": True, "id": ing.pk})


class AdminUnknownIngredientsView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        status_filter = (request.query_params.get("status") or "open").strip()
        qs = UnknownIngredientOccurrence.objects.filter(status=status_filter).select_related(
            "linked_ingredient"
        )[:100]
        return Response(
            {
                "results": [
                    {
                        "id": row.pk,
                        "raw_token": row.raw_token,
                        "normalized_token": row.normalized_token,
                        "occurrence_count": row.occurrence_count,
                        "status": row.status,
                        "linked_ingredient_id": row.linked_ingredient_id,
                        "last_seen_at": row.last_seen_at.isoformat(),
                    }
                    for row in qs
                ]
            }
        )

    @transaction.atomic
    def post(self, request):
        """Link unknown token to a curated Ingredient row."""
        data = request.data if isinstance(request.data, dict) else {}
        occ_id = data.get("occurrence_id")
        ingredient_id = data.get("ingredient_id")
        if not occ_id or not ingredient_id:
            return Response({"detail": "occurrence_id va ingredient_id kerak."}, status=400)
        occ = UnknownIngredientOccurrence.objects.filter(pk=occ_id).select_for_update().first()
        ing = Ingredient.objects.filter(pk=ingredient_id).first()
        if occ is None or ing is None:
            return Response({"detail": "Topilmadi."}, status=404)
        occ.status = UnknownIngredientOccurrence.Status.LINKED
        occ.linked_ingredient = ing
        occ.save(update_fields=["status", "linked_ingredient"])
        _audit_admin(
            request,
            "hair_advisor.unknown_ingredient_link",
            "unknown_ingredient",
            str(occ.pk),
            occ.raw_token,
            after={"ingredient_id": ing.pk},
        )
        return Response({"ok": True})


class AdminHairAdvisorOperationsView(UnthrottledAPIView):
    """Failed scans and analysis metadata without exposing full user payloads."""

    permission_classes = [IsAdmin]

    def get(self, request):
        failed_scans = HairScan.objects.filter(status=HairScan.Status.FAILED).order_by("-created_at")[:50]
        failed_rows = [
            {
                "scan_id": str(s.id),
                "error_code": s.error_code,
                "status": s.status,
                "input_method": s.input_method,
                "created_at": s.created_at.isoformat(),
            }
            for s in failed_scans
        ]
        analyses = (
            HairAnalysis.objects.select_related("scan")
            .order_by("-created_at")[:50]
        )
        analysis_rows = [
            {
                "analysis_id": a.pk,
                "scan_id": str(a.scan_id),
                "recommendation": a.recommendation,
                "algorithm_version": a.algorithm_version,
                "schema_version": a.schema_version,
                "prompt_version": a.prompt_version,
                "input_fingerprint": a.input_fingerprint,
                "data_confidence": a.data_confidence,
                "created_at": a.created_at.isoformat(),
            }
            for a in analyses
        ]
        ai_usage = AiGenerationUsage.objects.filter(kind="hair_advisor_explain").order_by("-id")[:100]
        usage_rows = [
            {
                "id": u.pk,
                "status": u.status,
                "model": u.model,
                "latency_ms": u.latency_ms,
                "cost_usd": float(u.cost_usd or 0),
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
            for u in ai_usage
        ]
        return Response(
            {
                "failed_scans": failed_rows,
                "recent_analyses": analysis_rows,
                "ai_explain_usage": usage_rows,
            }
        )