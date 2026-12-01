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
from hair_advisor.models import (
    HairAnalysis,
    HairProduct,
    HairScan,
    Ingredient,
    IngredientEvidence,
    UnknownIngredientOccurrence,
)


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
        page = max(int(request.query_params.get("page") or 1), 1)
        page_size = min(max(int(request.query_params.get("page_size") or 50), 1), 200)
        quality = (request.query_params.get("data_quality_status") or "").strip()
        if quality:
            qs = qs.filter(data_quality_status=quality)
        total = qs.count()
        offset = (page - 1) * page_size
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
            for ing in qs[offset : offset + page_size]
        ]
        return Response({"count": total, "page": page, "page_size": page_size, "results": rows})


class AdminIngredientDetailView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request, ingredient_id: int):
        ing = Ingredient.objects.filter(pk=ingredient_id).first()
        if ing is None:
            return Response({"detail": "Topilmadi."}, status=404)
        evidence = list(
            IngredientEvidence.objects.filter(ingredient=ing).values(
                "id",
                "claim",
                "source_title",
                "source_url",
                "evidence_type",
                "evidence_strength",
                "reviewed_at",
            )[:30]
        )
        audit = list(
            AuditLog.objects.filter(target_type="ingredient", target_id=str(ing.pk))
            .order_by("-created_at")
            .values("action", "created_at", "after_json")[:12]
        )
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
                "evidence": evidence,
                "audit_history": audit,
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
        page = max(int(request.query_params.get("page") or 1), 1)
        page_size = min(max(int(request.query_params.get("page_size") or 50), 1), 100)
        qs = UnknownIngredientOccurrence.objects.all().select_related("linked_ingredient").order_by(
            "-occurrence_count", "-last_seen_at"
        )
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        total = qs.count()
        offset = (page - 1) * page_size
        page_rows = list(qs[offset : offset + page_size])
        results = []
        for row in page_rows:
            sample_products = list(
                HairProduct.objects.filter(ingredient_list_raw__icontains=row.raw_token)
                .values("id", "brand", "name")[:5]
            )
            resolution_audit = list(
                AuditLog.objects.filter(target_type="unknown_ingredient", target_id=str(row.pk))
                .order_by("-created_at")
                .values("action", "created_at", "after_json")[:5]
            )
            results.append(
                {
                    "id": row.pk,
                    "raw_token": row.raw_token,
                    "normalized_token": row.normalized_token,
                    "occurrence_count": row.occurrence_count,
                    "status": row.status,
                    "linked_ingredient_id": row.linked_ingredient_id,
                    "linked_ingredient_name": row.linked_ingredient.inci_name if row.linked_ingredient else "",
                    "last_seen_at": row.last_seen_at.isoformat(),
                    "sample_products": sample_products,
                    "resolution_audit": resolution_audit,
                }
            )
        return Response({"count": total, "page": page, "page_size": page_size, "results": results})

    @transaction.atomic
    def post(self, request):
        """Resolve unknown token: link, add reviewed alias, or dismiss."""
        data = request.data if isinstance(request.data, dict) else {}
        occ_id = data.get("occurrence_id")
        if not occ_id:
            return Response({"detail": "occurrence_id kerak."}, status=400)
        action = (data.get("action") or "link").strip().lower()
        occ = UnknownIngredientOccurrence.objects.filter(pk=occ_id).select_for_update().first()
        if occ is None:
            return Response({"detail": "Topilmadi."}, status=404)

        if action == "dismiss":
            occ.status = UnknownIngredientOccurrence.Status.DISMISSED
            occ.save(update_fields=["status"])
            _audit_admin(
                request,
                "hair_advisor.unknown_ingredient_dismiss",
                "unknown_ingredient",
                str(occ.pk),
                occ.raw_token,
                after={"status": occ.status},
            )
            return Response({"ok": True, "status": occ.status})

        ingredient_id = data.get("ingredient_id")
        if not ingredient_id:
            return Response({"detail": "ingredient_id kerak."}, status=400)
        ing = Ingredient.objects.filter(pk=ingredient_id).select_for_update().first()
        if ing is None:
            return Response({"detail": "Ingredient topilmadi."}, status=404)

        if action == "alias":
            syns = list(ing.synonyms or [])
            token = occ.raw_token.strip()
            if token and token.lower() not in {s.lower() for s in syns}:
                syns.append(token[:200])
                ing.synonyms = syns[:40]
                ing.save(update_fields=["synonyms", "updated_at"])
            _audit_admin(
                request,
                "hair_advisor.unknown_ingredient_alias",
                "unknown_ingredient",
                str(occ.pk),
                occ.raw_token,
                after={"ingredient_id": ing.pk, "alias_added": token},
            )

        occ.status = UnknownIngredientOccurrence.Status.LINKED
        occ.linked_ingredient = ing
        occ.save(update_fields=["status", "linked_ingredient"])
        _audit_admin(
            request,
            "hair_advisor.unknown_ingredient_link",
            "unknown_ingredient",
            str(occ.pk),
            occ.raw_token,
            after={"ingredient_id": ing.pk, "action": action},
        )
        return Response({"ok": True, "status": occ.status})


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
        analysis_rows = []
        for a in analyses:
            result = a.result if isinstance(a.result, dict) else {}
            analysis_rows.append(
                {
                    "analysis_id": a.pk,
                    "scan_id": str(a.scan_id),
                    "recommendation": a.recommendation,
                    "algorithm_version": a.algorithm_version,
                    "schema_version": a.schema_version,
                    "prompt_version": a.prompt_version,
                    "input_fingerprint": a.input_fingerprint,
                    "data_confidence": a.data_confidence,
                    "has_verified_facts": bool(result.get("verified_facts")),
                    "has_generated_explanation": bool(result.get("generated_explanation")),
                    "ai_provider": (result.get("ai_operation") or {}).get("provider"),
                    "ai_status": (result.get("ai_operation") or {}).get("status"),
                    "created_at": a.created_at.isoformat(),
                }
            )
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
        from hair_advisor.services.recognition_metrics import build_scanner_recognition_summary

        scanner_summary = build_scanner_recognition_summary(days=7)
        return Response(
            {
                "failed_scans": failed_rows,
                "recent_analyses": analysis_rows,
                "ai_explain_usage": usage_rows,
                "scanner_recognition_summary": scanner_summary,
            }
        )