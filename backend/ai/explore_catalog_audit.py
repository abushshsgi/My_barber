"""Audit Explore / Try-On catalog rows (62 styles) for prompt and style-lock parity."""

from __future__ import annotations

from typing import Any

from ai.services.tryon_prompts import PRUNA_POSITIVE_PROMPT_MAX, build_tryon_prompt, resolve_tryon_prompt_version
from ai.services.tryon_style_lock import resolve_style_lock
from ai.style_prompts import style_detail_for
from ai.tryon_prompt_catalog import all_catalog_rows, slugs_needing_manual_review


def audit_explore_catalog(*, check_assets: bool = False) -> dict[str, Any]:
    """Return structured audit report. ``issues`` with severity error|warn."""
    rows = all_catalog_rows()
    issues: list[dict[str, Any]] = []
    seen_keys: set[str] = set()
    style_ids: set[str] = set()
    prompt_version = resolve_tryon_prompt_version()

    for row in rows:
        aud = str(row.get("audience") or "men").lower()
        slug = str(row.get("slug") or "").strip().lower()
        style_id = str(row.get("style_id") or "").strip()
        title = str(row.get("title") or slug)

        if not slug:
            issues.append({"severity": "error", "code": "missing_slug", "style_id": style_id})
            continue

        catalog_key = f"{aud}:{slug}"
        if catalog_key in seen_keys:
            issues.append(
                {"severity": "error", "code": "duplicate_catalog_key", "audience": aud, "slug": slug}
            )
        seen_keys.add(catalog_key)

        if style_id:
            if style_id in style_ids:
                issues.append({"severity": "error", "code": "duplicate_style_id", "style_id": style_id})
            style_ids.add(style_id)
            prefix = "men-" if aud == "men" else "women-"
            if not style_id.startswith(prefix):
                issues.append(
                    {
                        "severity": "error",
                        "code": "style_id_audience_mismatch",
                        "style_id": style_id,
                        "audience": aud,
                    }
                )

        detail = style_detail_for(aud, slug)
        if not detail:
            issues.append(
                {"severity": "error", "code": "missing_style_detail", "audience": aud, "slug": slug}
            )
            detail = slug.replace("-", " ")

        try:
            lock = resolve_style_lock(audience=aud, slug=slug, title=title)
            if not (lock.defining_features or "").strip():
                issues.append(
                    {"severity": "warn", "code": "empty_defining_features", "audience": aud, "slug": slug}
                )
            if aud == "women" and lock.hair_length in ("", "unknown"):
                issues.append(
                    {"severity": "warn", "code": "women_lock_incomplete", "audience": aud, "slug": slug}
                )
        except Exception as exc:
            issues.append(
                {
                    "severity": "error",
                    "code": "style_lock_error",
                    "audience": aud,
                    "slug": slug,
                    "detail": str(exc)[:200],
                }
            )

        try:
            prompt = build_tryon_prompt(
                title=title,
                style_detail=detail,
                audience=aud,
                slug=slug,
            )
            if len(prompt) > PRUNA_POSITIVE_PROMPT_MAX:
                issues.append(
                    {
                        "severity": "warn",
                        "code": "prompt_exceeds_pruna_budget",
                        "audience": aud,
                        "slug": slug,
                        "length": len(prompt),
                        "max": PRUNA_POSITIVE_PROMPT_MAX,
                    }
                )
            if prompt_version == "v2":
                has_identity = "IDENTITY PRESERVATION (layer A)" in prompt
                has_style_lock = "SELECTED HAIRSTYLE LOCK" in prompt
            elif prompt_version in {"pruna", "catalog"}:
                has_identity = any(
                    marker in prompt
                    for marker in (
                        "Do not change the face",
                        "Preserve the exact original person",
                        "Do not regenerate, reshape, beautify or modify the face",
                    )
                ) or "no new person" in prompt.lower()
                has_style_lock = "Catalog cut:" in prompt or "Reproduce this hairstyle" in prompt
            else:
                has_identity = "IDENTITY PRESERVATION" in prompt or "protected visual region" in prompt
                has_style_lock = "PROFESSIONAL HAIRSTYLE TRANSFORMATION" in prompt or "Catalog cut:" in prompt
            if not has_identity:
                issues.append(
                    {"severity": "error", "code": "missing_identity_block", "audience": aud, "slug": slug}
                )
            if not has_style_lock:
                issues.append(
                    {"severity": "error", "code": "missing_style_lock_block", "audience": aud, "slug": slug}
                )
        except Exception as exc:
            issues.append(
                {
                    "severity": "error",
                    "code": "prompt_build_error",
                    "audience": aud,
                    "slug": slug,
                    "detail": str(exc)[:200],
                }
            )

        if check_assets:
            from ai.explore_personas import has_persona_style_asset, list_explore_personas

            personas = list_explore_personas(aud)
            if not personas:
                issues.append(
                    {"severity": "warn", "code": "no_ready_explore_personas", "audience": aud, "slug": slug}
                )
            else:
                if not any(has_persona_style_asset(p["id"], slug) for p in personas):
                    issues.append(
                        {
                            "severity": "warn",
                            "code": "missing_explore_asset",
                            "audience": aud,
                            "slug": slug,
                        }
                    )

    for slug in sorted(slugs_needing_manual_review()):
        issues.append({"severity": "warn", "code": "manual_review_flag", "slug": slug})

    errors = sum(1 for i in issues if i.get("severity") == "error")
    warns = sum(1 for i in issues if i.get("severity") == "warn")
    return {
        "total_styles": len(rows),
        "men_styles": sum(1 for r in rows if str(r.get("audience")) == "men"),
        "women_styles": sum(1 for r in rows if str(r.get("audience")) == "women"),
        "error_count": errors,
        "warn_count": warns,
        "ok": errors == 0,
        "prompt_version": prompt_version,
        "issues": issues,
    }