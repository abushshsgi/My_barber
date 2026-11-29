"""Read-only catalog quality metrics (no writes, no external fetch)."""

from __future__ import annotations

from collections import Counter
from datetime import timedelta
from typing import Any

from django.db.models import Count, Max, Min, Q
from django.utils import timezone

from ai.models import CareProduct
from hair_advisor.models import HairProduct, ProductBarcode, ProductFormula


def _ingredient_complete_care() -> Q:
    return Q(ingredients_text__gt="") | ~Q(ingredients=[])


def _ingredient_complete_hair() -> Q:
    return Q(ingredient_list_raw__gt="") | ~Q(ingredient_list_normalized=[])


def compute_catalog_inventory() -> dict[str, Any]:
    now = timezone.now()
    stale_cutoff = now - timedelta(days=180)

    care_total = CareProduct.objects.count()
    care_published = CareProduct.objects.filter(is_published=True).count()
    care_verified_published = CareProduct.objects.filter(is_published=True, is_verified=True).count()
    care_unverified_published = CareProduct.objects.filter(is_published=True, is_verified=False).count()
    care_with_barcode = CareProduct.objects.exclude(barcode__isnull=True).exclude(barcode="").count()
    care_verified_with_barcode = (
        CareProduct.objects.filter(is_published=True, is_verified=True)
        .exclude(barcode__isnull=True)
        .exclude(barcode="")
        .count()
    )
    care_ingredients = CareProduct.objects.filter(_ingredient_complete_care()).count()
    care_verified_ingredients = (
        CareProduct.objects.filter(is_published=True, is_verified=True)
        .filter(_ingredient_complete_care())
        .count()
    )
    care_with_image = (
        CareProduct.objects.filter(Q(image__gt="") | Q(external_image_url__gt="")).count()
    )

    hp_total = HairProduct.objects.count()
    hp_verified = HairProduct.objects.filter(data_quality_status=HairProduct.DataQuality.VERIFIED).count()
    hp_verified_barcode = (
        HairProduct.objects.filter(data_quality_status=HairProduct.DataQuality.VERIFIED)
        .exclude(barcode="")
        .count()
    )
    hp_verified_ingredients = (
        HairProduct.objects.filter(data_quality_status=HairProduct.DataQuality.VERIFIED)
        .filter(_ingredient_complete_hair())
        .count()
    )

    extra_barcodes = ProductBarcode.objects.count()
    formulas_verified = ProductFormula.objects.filter(
        verification_status=ProductFormula.VerificationStatus.VERIFIED
    ).count()

    care_bounds = CareProduct.objects.aggregate(
        oldest=Min("created_at"),
        newest=Max("updated_at"),
    )
    hp_bounds = HairProduct.objects.filter(
        data_quality_status=HairProduct.DataQuality.VERIFIED
    ).aggregate(
        oldest_verified=Min("verified_at"),
        newest_verified=Max("verified_at"),
        last_touch=Max("updated_at"),
    )

    stale_verified = CareProduct.objects.filter(
        is_published=True,
        is_verified=True,
        updated_at__lt=stale_cutoff,
    ).count()

    # HairProduct barcodes shared across multiple verified rows (should be rare)
    dup_hair_barcode = list(
        HairProduct.objects.filter(data_quality_status=HairProduct.DataQuality.VERIFIED)
        .exclude(barcode="")
        .values("barcode")
        .annotate(n=Count("id"))
        .filter(n__gt=1)
        .order_by("-n")[:20]
    )

    # Care slug duplicates prevented by unique; barcode is unique on CareProduct — report empty barcodes collisions
    empty_barcode_published = CareProduct.objects.filter(is_published=True).filter(
        Q(barcode__isnull=True) | Q(barcode="")
    ).count()

    by_category = dict(
        CareProduct.objects.filter(is_published=True, is_verified=True)
        .values("category")
        .annotate(c=Count("id"))
        .order_by("-c")
        .values_list("category", "c")
    )

    care_linked_hair = (
        HairProduct.objects.filter(
            data_quality_status=HairProduct.DataQuality.VERIFIED,
            care_product__isnull=False,
        ).count()
    )

    mismatch_unverified_care = CareProduct.objects.filter(
        is_published=True,
        is_verified=True,
        hair_advisor_product__data_quality_status__in=[
            HairProduct.DataQuality.UNVERIFIED,
            HairProduct.DataQuality.PARTIAL,
            HairProduct.DataQuality.EXTERNAL,
        ],
    ).count()

    def pct(num: int, den: int) -> float | None:
        if den <= 0:
            return None
        return round(100.0 * num / den, 2)

    return {
        "generated_at": now.isoformat(),
        "care_product": {
            "total": care_total,
            "published": care_published,
            "verified_published": care_verified_published,
            "unverified_published": care_unverified_published,
            "with_barcode": care_with_barcode,
            "verified_published_with_barcode": care_verified_with_barcode,
            "with_ingredients": care_ingredients,
            "verified_published_with_ingredients": care_verified_ingredients,
            "with_image": care_with_image,
            "published_missing_barcode": empty_barcode_published,
            "verified_stale_updated_over_180d": stale_verified,
            "barcode_coverage_pct_verified_published": pct(
                care_verified_with_barcode, care_verified_published
            ),
            "ingredient_coverage_pct_verified_published": pct(
                care_verified_ingredients, care_verified_published
            ),
            "by_category_verified_published": by_category,
            "created_at_min": care_bounds["oldest"].isoformat() if care_bounds["oldest"] else None,
            "updated_at_max": care_bounds["newest"].isoformat() if care_bounds["newest"] else None,
        },
        "hair_product": {
            "total": hp_total,
            "verified": hp_verified,
            "verified_with_barcode": hp_verified_barcode,
            "verified_with_ingredients": hp_verified_ingredients,
            "verified_linked_to_care": care_linked_hair,
            "verified_formulas": formulas_verified,
            "extra_barcode_rows": extra_barcodes,
            "duplicate_verified_barcode_values": dup_hair_barcode,
            "verified_at_min": hp_bounds["oldest_verified"].isoformat()
            if hp_bounds["oldest_verified"]
            else None,
            "verified_at_max": hp_bounds["newest_verified"].isoformat()
            if hp_bounds["newest_verified"]
            else None,
            "updated_at_max": hp_bounds["last_touch"].isoformat() if hp_bounds["last_touch"] else None,
        },
        "integrity_signals": {
            "verified_care_with_nonverified_hair_row": mismatch_unverified_care,
        },
    }