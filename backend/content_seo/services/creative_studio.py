from __future__ import annotations

from decimal import Decimal

from django.conf import settings
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from ai.platform.constants import FEATURE_CONTENT_STUDIO
from ai.platform.runtime import assert_feature_budget, resolve_provider_model, validate_model_for_feature
from content_seo.models import ContentCreativeJob

ASPECT_TO_SIZE = {
    "1:1": (1024, 1024),
    "16:9": (1344, 768),
    "9:16": (768, 1344),
    "4:3": (1184, 880),
    "3:4": (880, 1184),
}

# Text-to-image models verified for Content Studio (not try-on edit pipeline).
CREATIVE_MODELS = (
    "runware:101@1",
    "runware:100@1",
)


def list_creative_models() -> list[dict]:
    out = []
    for mid in CREATIVE_MODELS:
        if validate_model_for_feature(FEATURE_CONTENT_STUDIO, mid) or mid.startswith("runware:"):
            out.append({"model_id": mid, "provider": "runware"})
    return out


def estimate_creative_cost_usd(*, model_name: str, purpose: str) -> Decimal:
    _ = model_name, purpose
    return Decimal("0.02")


def create_creative_job(
    *,
    purpose: str,
    prompt: str,
    aspect_ratio: str,
    model_name: str,
    admin_id: int | None,
    article_id: str | None = None,
    confirmed: bool = False,
) -> ContentCreativeJob:
    if not confirmed:
        raise ValidationError({"detail": "Generatsiya uchun confirmed=true kerak."})
    assert_feature_budget(FEATURE_CONTENT_STUDIO, extra_cost=estimate_creative_cost_usd(model_name=model_name, purpose=purpose))
    if aspect_ratio not in ASPECT_TO_SIZE:
        raise ValidationError({"aspect_ratio": "Qo'llab-quvvatlanmaydi."})
    chosen = model_name.strip() or resolve_provider_model(FEATURE_CONTENT_STUDIO)
    if chosen not in CREATIVE_MODELS and not chosen.startswith("runware:"):
        raise ValidationError({"model_name": "Model Content Studio creative uchun tasdiqlanmagan."})

    if getattr(settings, "CONTENT_AI_MOCK_ONLY", True) or not (getattr(settings, "RUNWARE_API_KEY", "") or "").strip():
        job = ContentCreativeJob.objects.create(
            purpose=purpose,
            status=ContentCreativeJob.Status.COMPLETED,
            provider="fixture",
            model_name=chosen,
            aspect_ratio=aspect_ratio,
            prompt=prompt[:4000],
            confirmed_at=timezone.now(),
            confirmed_by_admin_id=admin_id,
            result_media_path="",
            estimated_cost_usd=Decimal("0"),
            article_id=article_id,
            created_by_admin_id=admin_id,
            completed_at=timezone.now(),
        )
        job.error_message = "fixture: RUNWARE_API_KEY yo'q yoki mock-only"
        job.save(update_fields=["error_message"])
        return job

    width, height = ASPECT_TO_SIZE[aspect_ratio]
    from ai.services.runware_client import run_image_inference

    task = {
        "model": chosen,
        "positivePrompt": prompt[:2000],
        "width": width,
        "height": height,
    }
    try:
        result = run_image_inference(task)
    except Exception as exc:
        job = ContentCreativeJob.objects.create(
            purpose=purpose,
            status=ContentCreativeJob.Status.FAILED,
            model_name=chosen,
            aspect_ratio=aspect_ratio,
            prompt=prompt[:4000],
            confirmed_at=timezone.now(),
            confirmed_by_admin_id=admin_id,
            error_message=str(exc)[:500],
            article_id=article_id,
            created_by_admin_id=admin_id,
            completed_at=timezone.now(),
        )
        return job

    media_url = ""
    data = result.get("data") if isinstance(result, dict) else None
    if isinstance(data, list) and data:
        media_url = str((data[0] or {}).get("imageURL") or "")
    cost = Decimal(str((result.get("cost") if isinstance(result, dict) else None) or "0.02"))
    job = ContentCreativeJob.objects.create(
        purpose=purpose,
        status=ContentCreativeJob.Status.COMPLETED,
        provider="runware",
        model_name=chosen,
        aspect_ratio=aspect_ratio,
        prompt=prompt[:4000],
        confirmed_at=timezone.now(),
        confirmed_by_admin_id=admin_id,
        result_media_path=media_url[:320],
        estimated_cost_usd=cost,
        article_id=article_id,
        created_by_admin_id=admin_id,
        completed_at=timezone.now(),
    )
    from ai.platform.runtime import write_audit_log

    write_audit_log(
        feature_key=FEATURE_CONTENT_STUDIO,
        provider="runware",
        model_id=chosen,
        status="success",
        cost_usd=cost,
        request_text=purpose,
        response_text=media_url[:200],
    )
    return job