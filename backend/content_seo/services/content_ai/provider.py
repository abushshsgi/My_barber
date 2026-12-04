from __future__ import annotations

import json
import logging
import urllib.error
import urllib.request
from dataclasses import dataclass
from decimal import Decimal
from typing import Any

from django.conf import settings

from content_seo.services.content_ai.mock_policy import mock_only_blocks_live_provider, synthetic_fixture_allowed

logger = logging.getLogger(__name__)


class ContentAiProviderError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass
class ContentAiProviderResult:
    provider: str
    model_name: str
    input_tokens: int
    output_tokens: int
    estimated_cost_usd: Decimal
    payload: dict[str, Any]


def _provider_diagnostics(*, mock_only: bool, gemini_configured: bool) -> dict[str, Any]:
    from content_seo.services.content_ai.queue import is_queue_enabled, queue_health_lite

    return {
        "gemini_api_key_configured": gemini_configured,
        "content_ai_provider_setting": settings.CONTENT_AI_PROVIDER,
        "queue_enabled": is_queue_enabled(),
        "queue": queue_health_lite(),
        "content_ai_fixture_mode": bool(getattr(settings, "CONTENT_AI_FIXTURE_MODE", False)),
        "content_ai_force_sync": bool(getattr(settings, "CONTENT_AI_FORCE_SYNC", False)),
    }


def content_ai_provider_status() -> dict[str, Any]:
    mock_only = bool(getattr(settings, "CONTENT_AI_MOCK_ONLY", True))
    key = (getattr(settings, "GEMINI_API_KEY", None) or "").strip()
    gemini_configured = bool(key)
    diagnostics = _provider_diagnostics(mock_only=mock_only, gemini_configured=gemini_configured)

    if synthetic_fixture_allowed():
        reason = "test_fixture" if getattr(settings, "CONTENT_AI_FIXTURE_MODE", False) else "mock_only_local"
        return {
            "state": "fixture",
            "provider": "fixture",
            "model": settings.CONTENT_AI_MODEL,
            "reason": reason,
            "is_synthetic": True,
            "content_ai_mock_only": mock_only,
            **diagnostics,
        }
    if mock_only or mock_only_blocks_live_provider():
        return {
            "state": "unavailable",
            "provider": "none",
            "model": settings.CONTENT_AI_MODEL,
            "reason": "content_ai_mock_only",
            "is_synthetic": False,
            "content_ai_mock_only": True,
            **diagnostics,
        }
    if settings.CONTENT_AI_PROVIDER == "gemini" and key:
        return {
            "state": "ready",
            "provider": "gemini",
            "model": settings.CONTENT_AI_MODEL,
            "reason": "",
            "is_synthetic": False,
            "content_ai_mock_only": False,
            **diagnostics,
        }
    return {
        "state": "unavailable",
        "provider": settings.CONTENT_AI_PROVIDER,
        "model": settings.CONTENT_AI_MODEL,
        "reason": "missing_credentials",
        "is_synthetic": False,
        "content_ai_mock_only": mock_only,
        **diagnostics,
    }


def _gemini_generate_json(*, system: str, user: str, schema_hint: str) -> ContentAiProviderResult:
    api_key = (getattr(settings, "GEMINI_API_KEY", None) or "").strip()
    if not api_key:
        raise ContentAiProviderError("unavailable", "Gemini API key yo'q.")
    try:
        from ai.platform.constants import FEATURE_CONTENT_STUDIO
        from ai.platform.runtime import resolve_provider_model

        model = resolve_provider_model(FEATURE_CONTENT_STUDIO) or settings.CONTENT_AI_MODEL
    except Exception:
        model = settings.CONTENT_AI_MODEL
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent?key={api_key}"
    )
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": user}]}],
        "generationConfig": {
            "temperature": 0.35,
            "maxOutputTokens": 4096,
            "responseMimeType": "application/json",
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=max(15, settings.CONTENT_AI_JOB_TIMEOUT_SEC)) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:400]
        raise ContentAiProviderError("provider_http", detail) from exc
    except urllib.error.URLError as exc:
        raise ContentAiProviderError("provider_network", str(exc)) from exc

    text = ""
    for candidate in raw.get("candidates") or []:
        for part in (candidate.get("content") or {}).get("parts") or []:
            text += part.get("text") or ""
    text = text.strip()
    if not text:
        raise ContentAiProviderError("empty_response", "Model javob bermadi.")
    try:
        payload = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ContentAiProviderError("invalid_json", f"JSON emas: {text[:120]}") from exc
    if not isinstance(payload, dict):
        raise ContentAiProviderError("invalid_schema", schema_hint)
    usage = raw.get("usageMetadata") or {}
    in_tok = int(usage.get("promptTokenCount") or 0)
    out_tok = int(usage.get("candidatesTokenCount") or 0)
    cost = Decimal(str(round((in_tok * 0.00000015) + (out_tok * 0.0000006), 6)))
    return ContentAiProviderResult(
        provider="gemini",
        model_name=model,
        input_tokens=in_tok,
        output_tokens=out_tok,
        estimated_cost_usd=cost,
        payload=payload,
    )


def _fixture_json(operation: str, article_snapshot: dict[str, Any], extra: dict[str, Any]) -> ContentAiProviderResult:
    locale = article_snapshot.get("locale") or "uz"
    title = article_snapshot.get("title") or "Maqola"
    if operation == "editorial_review":
        payload = {
            "issues": [
                {
                    "category": "structure",
                    "severity": "low",
                    "section": "body",
                    "excerpt": (article_snapshot.get("content") or "")[:80],
                    "explanation": "Fixture: tuzilmani tekshiring.",
                    "suggested_correction": "# " + title,
                    "requires_human": True,
                }
            ]
        }
    elif operation == "generate_outline":
        payload = {
            "outline": [
                {"heading": title, "summary": "Kirish"},
                {"heading": "Asosiy maslahatlar", "summary": "Amaliy qadamlar"},
                {"heading": "Xulosa", "summary": "Qisqa yakun"},
            ]
        }
    elif operation == "translate":
        payload = {
            "title": title,
            "seo_title": article_snapshot.get("seo_title") or title,
            "meta_description": article_snapshot.get("meta_description") or "",
            "excerpt": article_snapshot.get("excerpt") or "",
            "content": article_snapshot.get("content") or "# " + title,
        }
    elif operation == "seo_assist":
        payload = {
            "seo_title": title[:60],
            "meta_description": f"{title} — MySaloon qo'llanmasi ({locale}).",
            "internal_links": [{"slug": "virtual-soch-turmagini-sinab-korish", "anchor": "Virtual try-on"}],
        }
    elif operation == "generate_headline":
        payload = {"headline": title, "variants": [title, f"{title} — MySaloon"]}
    elif operation == "generate_description":
        payload = {"description": article_snapshot.get("meta_description") or f"{title} haqida qisqa tavsif."}
    elif operation == "ad_copy":
        platform = extra.get("platform") or "social"
        brief = (extra.get("brief") or title)[:120]
        payload = {
            "copy": f"[{platform}] {brief} — MySaloon (fixture).",
            "variants": [f"Variant A ({platform})", f"Variant B ({platform})"],
        }
    elif operation == "content_brief":
        payload = {"brief": {"goal": "Ma'lumot berish", "audience": "Foydalanuvchilar", "key_points": [title]}}
    elif operation == "summarize":
        payload = {"summary": f"{title} — qisqa xulosa.", "content": (article_snapshot.get("content") or "")[:200]}
    elif operation == "internal_links":
        payload = {"links": [{"slug": "virtual-soch-turmagini-sinab-korish", "anchor": "Virtual try-on", "reason": "Morf AI"}]}
    elif operation == "generate_draft":
        payload = {
            "title": title,
            "seo_title": title[:60],
            "meta_description": f"{title} — MySaloon.",
            "excerpt": article_snapshot.get("excerpt") or "",
            "content": f"# {title}\n\nFixture qoralama.",
        }
    else:
        section = extra.get("section_heading") or "Asosiy bo'lim"
        payload = {
            "content": f"## {section}\n\nFixture matn — {title} uchun qoralama ({operation}).",
            "section": section,
        }
    return ContentAiProviderResult(
        provider="fixture",
        model_name="fixture-content-v1",
        input_tokens=64,
        output_tokens=128,
        estimated_cost_usd=Decimal("0"),
        payload=payload,
    )


def run_provider_operation(
    operation: str,
    *,
    article_snapshot: dict[str, Any],
    extra: dict[str, Any] | None = None,
) -> ContentAiProviderResult:
    extra = extra or {}
    status = content_ai_provider_status()
    if status["state"] == "fixture":
        return _fixture_json(operation, article_snapshot, extra)

    if mock_only_blocks_live_provider():
        raise ContentAiProviderError("mock_only", "Content AI mock-only rejimida — jonli provayder o'chirilgan.")

    if status["state"] != "ready":
        raise ContentAiProviderError("unavailable", "AI provayder sozlanmagan.")

    locale = article_snapshot.get("locale") or "uz"
    glossary = extra.get("glossary_terms") or []
    glossary_block = ""
    if glossary:
        glossary_block = "Glossary (qat'iy):\n" + "\n".join(
            f"- {g['source']} → {g['target']}" for g in glossary[:40]
        )

    from ai.platform.constants import FEATURE_CONTENT_STUDIO
    from ai.platform.runtime import resolve_prompt_override

    override, ab_variant, prompt_version_id = resolve_prompt_override(
        FEATURE_CONTENT_STUDIO,
    )
    brand_block = (extra.get("brand_context") or "").strip()
    system = (
        "You are MySaloon Content Studio. Respond ONLY with valid JSON. "
        "Never invent medical claims. Preserve Markdown links. "
        f"Article locale: {locale}."
    )
    if override:
        system = override + "\n\n" + system
    if brand_block:
        system += "\n\nApproved brand context:\n" + brand_block[:3500]
    user = json.dumps(
        {
            "operation": operation,
            "article": article_snapshot,
            "params": extra,
            "glossary": glossary_block,
            "ab_variant": ab_variant,
            "prompt_version_id": prompt_version_id,
        },
        ensure_ascii=False,
    )
    schema = {
        "editorial_review": '{"issues":[{"category","severity","section","excerpt","explanation","suggested_correction","requires_human"}]}',
        "generate_draft": '{"title","seo_title","meta_description","excerpt","content"}',
        "generate_outline": '{"outline":[{"heading","summary"}]}',
        "generate_section": '{"section","content"}',
        "rewrite": '{"content"}',
        "expand": '{"content"}',
        "summarize": '{"summary","content"}',
        "seo_assist": '{"seo_title","meta_description","internal_links":[{"slug","anchor"}]}',
        "internal_links": '{"links":[{"slug","anchor","reason"}]}',
        "translate": '{"title","seo_title","meta_description","excerpt","content"}',
        "generate_headline": '{"headline","variants":[]}',
        "generate_description": '{"description"}',
        "ad_copy": '{"copy","variants":[]}',
        "content_brief": '{"brief"}',
    }.get(operation, '{"content"}')
    return _gemini_generate_json(system=system, user=user, schema_hint=schema)