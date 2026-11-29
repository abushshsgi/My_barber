"""Admin Hair Advisor verified catalog (HairProduct) list, detail, corrections."""

from __future__ import annotations

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.response import Response

from accounts.permissions import IsAdmin
from ai.unthrottled import UnthrottledAPIView
from control_panel.models import AuditLog
from hair_advisor.admin_intelligence_views import _audit_admin
from hair_advisor.models import HairProduct


def _product_row(hp: HairProduct) -> dict:
    return {
        "id": hp.pk,
        "public_id": str(hp.public_id),
        "barcode": hp.barcode,
        "brand": hp.brand,
        "name": hp.name,
        "category": hp.category,
        "data_quality_status": hp.data_quality_status,
        "care_product_id": hp.care_product_id,
        "verified_at": hp.verified_at.isoformat() if hp.verified_at else None,
        "updated_at": hp.updated_at.isoformat() if hp.updated_at else None,
        "ingredient_count": len(hp.ingredient_list_normalized or []),
    }


class AdminHairProductListView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        quality = (request.query_params.get("data_quality_status") or "").strip()
        page = max(int(request.query_params.get("page") or 1), 1)
        page_size = min(max(int(request.query_params.get("page_size") or 25), 1), 100)

        qs = HairProduct.objects.all().order_by("-updated_at")
        if q:
            qs = qs.filter(
                Q(name__icontains=q)
                | Q(brand__icontains=q)
                | Q(barcode__icontains=q)
                | Q(ingredient_list_raw__icontains=q)
            )
        if quality:
            qs = qs.filter(data_quality_status=quality)

        total = qs.count()
        offset = (page - 1) * page_size
        rows = [_product_row(hp) for hp in qs[offset : offset + page_size]]
        return Response(
            {
                "count": total,
                "page": page,
                "page_size": page_size,
                "results": rows,
            }
        )


class AdminHairProductDetailView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get(self, request, product_id: int):
        hp = (
            HairProduct.objects.filter(pk=product_id)
            .prefetch_related("sources", "product_ingredients__ingredient")
            .first()
        )
        if hp is None:
            return Response({"detail": "Topilmadi."}, status=404)

        sources = [
            {
                "id": s.pk,
                "source_type": s.source_type,
                "external_id": s.external_id,
                "fetched_at": s.fetched_at.isoformat() if s.fetched_at else None,
            }
            for s in hp.sources.all()[:20]
        ]
        linked = [
            {
                "ingredient_id": pi.ingredient_id,
                "inci_name": pi.ingredient.inci_name,
                "declared_position": pi.declared_position,
                "source_text": pi.source_text,
            }
            for pi in hp.product_ingredients.select_related("ingredient").all()[:200]
        ]
        audit = list(
            AuditLog.objects.filter(target_type="hair_product", target_id=str(hp.pk))
            .order_by("-created_at")
            .values("action", "created_at", "after_json")[:15]
        )
        return Response(
            {
                "product": {
                    **_product_row(hp),
                    "description": hp.description,
                    "ingredient_list_raw": hp.ingredient_list_raw,
                    "ingredient_list_normalized": hp.ingredient_list_normalized or [],
                    "formula_version": hp.formula_version,
                    "product_variant": hp.product_variant,
                    "manufacturer": hp.manufacturer,
                    "sources": sources,
                    "product_ingredients": linked,
                    "audit_history": audit,
                }
            }
        )

    @transaction.atomic
    def patch(self, request, product_id: int):
        hp = HairProduct.objects.filter(pk=product_id).select_for_update().first()
        if hp is None:
            return Response({"detail": "Topilmadi."}, status=404)
        data = request.data if isinstance(request.data, dict) else {}
        before = {
            "name": hp.name,
            "brand": hp.brand,
            "data_quality_status": hp.data_quality_status,
        }
        for field in ("name", "brand", "barcode", "description", "data_quality_status", "ingredient_list_raw"):
            if field in data:
                val = data[field]
                if field == "ingredient_list_raw":
                    hp.ingredient_list_raw = str(val)[:8000]
                else:
                    setattr(hp, field, str(val)[:500])
        if "ingredient_list_normalized" in data and isinstance(data["ingredient_list_normalized"], list):
            hp.ingredient_list_normalized = [str(x)[:200] for x in data["ingredient_list_normalized"]][:200]
        if data.get("mark_verified"):
            hp.data_quality_status = HairProduct.DataQuality.VERIFIED
            hp.verified_at = timezone.now()
        hp.save()
        _audit_admin(
            request,
            "hair_advisor.product_update",
            "hair_product",
            str(hp.pk),
            f"{hp.brand} {hp.name}".strip(),
            after={"before": before, "after_quality": hp.data_quality_status},
        )
        return Response({"ok": True, "product": _product_row(hp)})