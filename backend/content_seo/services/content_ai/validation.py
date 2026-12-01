from __future__ import annotations

from typing import Any


def validate_result_payload(operation: str, payload: dict[str, Any]) -> str:
    if not isinstance(payload, dict):
        return "invalid_schema: root must be object"
    if operation == "editorial_review":
        issues = payload.get("issues")
        if not isinstance(issues, list):
            return "invalid_schema: issues[] required"
        return ""
    if operation == "generate_outline":
        outline = payload.get("outline")
        if not isinstance(outline, list) or not outline:
            return "invalid_schema: outline[] required"
        return ""
    if operation == "internal_links":
        links = payload.get("links")
        if links is not None and not isinstance(links, list):
            return "invalid_schema: links must be list"
        return ""
    if operation == "seo_assist":
        for key in ("seo_title", "meta_description"):
            if key in payload and not isinstance(payload.get(key), str):
                return f"invalid_schema: {key} must be string"
        return ""
    if operation in {"generate_headline", "generate_description"}:
        for key in ("headline", "description", "variants"):
            if key in payload and not isinstance(payload.get(key), (str, list)):
                return f"invalid_schema: {key}"
        return ""
    if operation == "ad_copy":
        if "copy" not in payload and "variants" not in payload:
            return "invalid_schema: copy or variants required"
        return ""
    if operation == "content_brief":
        if not isinstance(payload.get("brief"), (str, dict)):
            return "invalid_schema: brief required"
        return ""
    if operation == "summarize":
        if not isinstance(payload.get("summary"), str):
            return "invalid_schema: summary required"
        return ""
    for key in ("content", "title", "meta_description", "excerpt", "seo_title"):
        if key in payload and not isinstance(payload.get(key), str):
            return f"invalid_schema: {key} must be string"
    return ""