from __future__ import annotations

import random
from decimal import Decimal
from typing import Any

from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from ai.models import AiGenerationUsage, MorphAiSettings
from ai.morph_analytics import load_usage_facts, rollup_usage_facts
from ai.platform.constants import (
    AI_FEATURES,
    FEATURE_CHAT,
    FEATURE_CONTENT_STUDIO,
    FEATURE_FACE_CHECK,
    FEATURE_HAIR_ADVISOR,
    FEATURE_STUDIO,
    FEATURE_TRYON,
    MORPH_KIND_MAP,
)
from ai.platform.models import AiFeatureBudget, AiGenerationAuditLog, AiPromptTemplate, AiPromptVersion, AiProviderModel
from ai.platform.redact import redact_text


def _settings() -> MorphAiSettings:
    return MorphAiSettings.load()


def feature_enabled(feature_key: str) -> bool:
    s = _settings()
    mapping = {
        FEATURE_TRYON: s.tryon_enabled,
        "analyze": s.analyze_enabled,
        "studio": s.tryon_enabled,
        FEATURE_FACE_CHECK: s.face_check_enabled,
        FEATURE_CHAT: s.chat_enabled,
        FEATURE_CONTENT_STUDIO: s.content_studio_ai_enabled,
        FEATURE_HAIR_ADVISOR: s.hair_advisor_ai_enabled,
    }
    return bool(mapping.get(feature_key, True))


def feature_disabled_message(feature_key: str) -> str | None:
    if feature_enabled(feature_key):
        return None
    return "Morf AI hozir ishlamayapti."


def _env_default_model(feature_key: str) -> str:
    if feature_key == FEATURE_TRYON:
        from ai.services.runware_tryon import DEFAULT_TRYON_MODEL

        return (getattr(settings, "RUNWARE_TRYON_MODEL", None) or DEFAULT_TRYON_MODEL).strip()
    if feature_key == FEATURE_CHAT:
        return (getattr(settings, "GEMINI_CHAT_MODEL", None) or getattr(settings, "GEMINI_MODEL", "") or "").strip()
    if feature_key in (FEATURE_CONTENT_STUDIO, FEATURE_HAIR_ADVISOR):
        return (getattr(settings, "CONTENT_AI_MODEL", None) or getattr(settings, "GEMINI_MODEL", "") or "").strip()
    return (getattr(settings, "GEMINI_MODEL", None) or "").strip()


def validate_model_for_feature(feature_key: str, model_id: str) -> bool:
    row = AiProviderModel.objects.filter(model_id=model_id, is_active=True).first()
    if not row:
        return False
    feats = row.supported_features or []
    if feats and feature_key not in feats:
        return False
    caps = row.capabilities or {}
    if feature_key == FEATURE_TRYON and caps.get("image_edit") is False:
        return False
    return True


def resolve_provider_model(feature_key: str, *, kind: str | None = None) -> str:
    s = _settings()
    preferred = (s.preferred_model or "").strip()
    if preferred and validate_model_for_feature(feature_key, preferred):
        return preferred
    if kind == "tryon" or feature_key == FEATURE_TRYON:
        env_model = _env_default_model(FEATURE_TRYON)
        if validate_model_for_feature(FEATURE_TRYON, env_model) or not AiProviderModel.objects.filter(is_active=True).exists():
            return env_model
    default = _env_default_model(feature_key)
    try:
        row = (
            AiProviderModel.objects.filter(is_active=True, supported_features__contains=feature_key)
            .order_by("id")
            .first()
        )
    except Exception:
        row = None
        for candidate in AiProviderModel.objects.filter(is_active=True).order_by("id")[:50]:
            feats = candidate.supported_features or []
            if feature_key in feats:
                row = candidate
                break
    if row:
        return row.model_id
    return default


def resolve_prompt_override(feature_key: str, *, user_id: int | None = None) -> tuple[str, str, int | None]:
    """Returns (override_text, ab_variant, prompt_version_id). Empty override keeps default prompt."""
    template = AiPromptTemplate.objects.filter(feature_key=feature_key).order_by("-updated_at").first()
    if template and template.active_version_id:
        variant = "A"
        version_id = template.active_version_id
        if template.ab_enabled and template.ab_version_b_id:
            use_b = random.randint(1, 100) <= max(0, min(100, template.ab_traffic_percent_b))
            if use_b:
                variant = "B"
                version_id = template.ab_version_b_id
        version = AiPromptVersion.objects.filter(pk=version_id).first()
        if version and version.body.strip():
            return (version.body.strip(), variant, version.id)

    from ai.morph_ops import pick_ab_prompt

    legacy_prompt, variant = pick_ab_prompt() if feature_key == FEATURE_TRYON else ("", "A")
    return (legacy_prompt or "", variant, None)


def _feature_inflight_count(feature_key: str) -> int:
    """Active jobs per feature — durable DB state, not completed usage rows."""
    if feature_key == FEATURE_CONTENT_STUDIO:
        try:
            from content_seo.models import ContentAiJob

            return ContentAiJob.objects.filter(
                status__in=[ContentAiJob.Status.QUEUED, ContentAiJob.Status.RUNNING],
            ).count()
        except Exception:
            return 0

    kind = MORPH_KIND_MAP.get(feature_key)
    if not kind:
        return 0

    try:
        from ai.models import TryOnTask
        from ai.services.tryon_queue import STATUS_PENDING, STATUS_PROCESSING, STATUS_RETRYING

        if feature_key in (FEATURE_TRYON, FEATURE_STUDIO):
            return TryOnTask.objects.filter(
                status__in=[STATUS_PENDING, STATUS_PROCESSING, STATUS_RETRYING],
            ).count()
    except Exception:
        pass

    window = timezone.now() - timezone.timedelta(minutes=2)
    morph_kind = kind
    if feature_key == FEATURE_STUDIO:
        morph_kind = "studio"
    return AiGenerationUsage.objects.filter(
        kind=morph_kind,
        created_at__gte=window,
        latency_ms=0,
        status=AiGenerationUsage.Status.SUCCESS,
    ).count()


def _today_spend_usd(*, feature_key: str) -> Decimal:
    kind = MORPH_KIND_MAP.get(feature_key)
    today_start = timezone.localtime(timezone.now()).replace(hour=0, minute=0, second=0, microsecond=0)
    if kind:
        qs = AiGenerationUsage.objects.filter(created_at__gte=today_start, kind=kind)
    elif feature_key == FEATURE_CONTENT_STUDIO:
        from content_seo.models import ContentAiJob

        total = (
            ContentAiJob.objects.filter(created_at__gte=today_start)
            .exclude(status=ContentAiJob.Status.CANCELLED)
            .aggregate(s=Sum("estimated_cost_usd"))
            .get("s")
        )
        return Decimal(str(total or 0))
    else:
        qs = AiGenerationUsage.objects.filter(created_at__gte=today_start)
    spent = qs.aggregate(s=Sum("cost_usd")).get("s")
    return Decimal(str(spent or 0))


@transaction.atomic
def assert_feature_budget(feature_key: str, *, extra_cost: Decimal = Decimal("0")) -> None:
    from rest_framework.exceptions import ValidationError

    row, _ = AiFeatureBudget.objects.select_for_update().get_or_create(
        feature_key=feature_key,
        defaults={"daily_budget_usd": Decimal("0"), "budget_enforce": False},
    )
    if not row.budget_enforce or (row.daily_budget_usd or 0) <= 0:
        return
    spent = _today_spend_usd(feature_key=feature_key)
    if spent + extra_cost > row.daily_budget_usd:
        raise ValidationError({"detail": f"Kunlik {feature_key} AI byudjeti tugagan."})

    limit = row.max_concurrent or 0
    if limit > 0:
        inflight = _feature_inflight_count(feature_key)
        if inflight >= limit:
            raise ValidationError({"detail": f"{feature_key} parallel limit ({limit}) band."})


def write_audit_log(
    *,
    feature_key: str,
    provider: str,
    model_id: str,
    status: str,
    latency_ms: int = 0,
    cost_usd: Decimal | float = 0,
    request_text: str = "",
    response_text: str = "",
    error_detail: str = "",
    usage_id: int | None = None,
    prompt_version_id: int | None = None,
    ab_variant: str = "",
) -> AiGenerationAuditLog | None:
    try:
        st = AiGenerationAuditLog.Status.SUCCESS if status == "success" else AiGenerationAuditLog.Status.FAILED
        return AiGenerationAuditLog.objects.create(
            usage_id=usage_id,
            feature_key=feature_key,
            provider=provider[:32],
            model_id=model_id[:120],
            prompt_version_id=prompt_version_id,
            ab_variant=(ab_variant or "")[:8],
            request_summary=redact_text(request_text, limit=1500),
            response_summary=redact_text(response_text, limit=1500),
            status=st,
            latency_ms=max(0, int(latency_ms or 0)),
            cost_usd=Decimal(str(cost_usd or 0)),
            error_redacted=redact_text(error_detail, limit=480),
        )
    except Exception:
        return None


def monitoring_summary(*, start, end) -> dict[str, Any]:
    qs = AiGenerationUsage.objects.filter(created_at__gte=start, created_at__lte=end)
    total = qs.count()
    success = qs.filter(status=AiGenerationUsage.Status.SUCCESS).count()
    failed = total - success
    from django.db.models import Count

    by_provider = list(qs.values("provider").annotate(total=Count("id")).order_by("-total"))
    latencies = list(qs.filter(latency_ms__gt=0).values_list("latency_ms", flat=True)[:5000])
    latencies.sort()
    p95 = latencies[int(len(latencies) * 0.95)] if latencies else None
    median = latencies[len(latencies) // 2] if latencies else None
    rollup = rollup_usage_facts(load_usage_facts(qs))
    queue_block: dict[str, Any] = {}
    try:
        from ai.models import TryOnTask

        queue_block = {
            "tryon_pending": TryOnTask.objects.filter(status=TryOnTask.Status.PENDING).count(),
            "tryon_processing": TryOnTask.objects.filter(
                status__in=(TryOnTask.Status.PROCESSING, TryOnTask.Status.RETRYING)
            ).count(),
        }
    except Exception:
        queue_block = {"tryon_pending": None, "tryon_processing": None}

    timeouts = qs.filter(status=AiGenerationUsage.Status.FAILED).count()
    return {
        "features_tracked": list(AI_FEATURES),
        "period": {"start": start.isoformat(), "end": end.isoformat()},
        "totals": {
            "requests": total,
            "success": success,
            "failed": failed,
            "success_rate": round((success / total) * 100, 2) if total else 100.0,
            "failure_rate": round((failed / total) * 100, 2) if total else 0.0,
            "cost_usd": str(rollup["totals"]["cost"]),
            "failed_including_timeouts": timeouts,
        },
        "latency_ms": {"median": median, "p95": p95},
        "by_provider": by_provider,
        "queues": queue_block,
    }


def ensure_default_prompts() -> None:
    """Idempotent default prompt templates for platform registry (rollback via versions)."""
    from ai.platform.constants import FEATURE_CHAT, FEATURE_HAIR_ADVISOR, FEATURE_TRYON

    seeds = [
        (
            FEATURE_TRYON,
            "tryon-main",
            "Try-on generation",
            "Optional admin override appended to built-in per-slug prompts. Leave body empty to use catalog prompts only.",
        ),
        (
            FEATURE_CHAT,
            "morf-chat-main",
            "Morf AI chat",
            "Supplemental chat instructions (identity-safe). Empty = built-in Morf chat prompt only.",
        ),
        (
            FEATURE_HAIR_ADVISOR,
            "hair-advisor-explain",
            "Hair Advisor explanations",
            "Optional override for ingredient/product explanation tone. Empty = built-in schemas.",
        ),
    ]
    for feature_key, slug, title, description in seeds:
        tmpl = AiPromptTemplate.objects.filter(feature_key=feature_key, slug=slug).first()
        if tmpl is None:
            tmpl = AiPromptTemplate.objects.create(
                feature_key=feature_key,
                slug=slug,
                title=title,
                description=description,
            )
        if not tmpl.versions.exists():
            v = AiPromptVersion.objects.create(
                template=tmpl,
                version=1,
                body="",
                change_notes="Phase 4 default seed — inactive until admin publishes body.",
                is_active=True,
            )
            if not tmpl.active_version_id:
                tmpl.active_version = v
                tmpl.save(update_fields=["active_version", "updated_at"])


def ensure_default_registry() -> None:
    """Idempotent seed for model registry (Runware + Gemini only)."""
    from ai.services.runware_tryon import DEFAULT_TRYON_MODEL, VERIFIED_EDIT_MODELS

    for mid in VERIFIED_EDIT_MODELS:
        AiProviderModel.objects.update_or_create(
            model_id=mid,
            defaults={
                "provider": "runware",
                "display_name": mid,
                "capabilities": {"image_edit": True},
                "supported_features": [FEATURE_TRYON, "studio"],
                "is_active": True,
            },
        )
    gemini_chat = getattr(settings, "GEMINI_CHAT_MODEL", "gemini-2.5-flash-lite")
    for mid in {gemini_chat, getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash"), getattr(settings, "CONTENT_AI_MODEL", "gemini-2.5-flash-lite")}:
        if not mid:
            continue
        AiProviderModel.objects.update_or_create(
            model_id=mid,
            defaults={
                "provider": "gemini",
                "display_name": mid,
                "capabilities": {"json": True, "text": True},
                "supported_features": [
                    FEATURE_CHAT,
                    "analyze",
                    FEATURE_FACE_CHECK,
                    FEATURE_CONTENT_STUDIO,
                    FEATURE_HAIR_ADVISOR,
                ],
                "is_active": True,
            },
        )
    ensure_default_prompts()