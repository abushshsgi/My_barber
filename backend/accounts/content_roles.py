"""Content Studio admin capability roles (server-side authorization)."""

from __future__ import annotations

CONTENT_CAPABILITY_SUPER = "content.super"

CONTENT_VIEW = "content.view"
CONTENT_EDIT = "content.edit"
CONTENT_TRANSLATE = "content.translate"
CONTENT_REVIEW = "content.review"
CONTENT_PUBLISH = "content.publish"
CONTENT_SEO = "content.seo"
CONTENT_AI = "content.ai"
CONTENT_ANALYTICS = "content.analytics"

ROLE_CAPABILITIES: dict[str, frozenset[str]] = {
    "super_admin": frozenset({CONTENT_CAPABILITY_SUPER}),
    "content_editor": frozenset({CONTENT_VIEW, CONTENT_EDIT}),
    "translator": frozenset({CONTENT_VIEW, CONTENT_EDIT, CONTENT_TRANSLATE}),
    "editorial_reviewer": frozenset({CONTENT_VIEW, CONTENT_EDIT, CONTENT_REVIEW}),
    "publisher": frozenset({CONTENT_VIEW, CONTENT_PUBLISH, CONTENT_REVIEW}),
    "seo_manager": frozenset({CONTENT_VIEW, CONTENT_SEO, CONTENT_EDIT}),
}

CONTENT_ROLE_CHOICES = [(k, k.replace("_", " ").title()) for k in ROLE_CAPABILITIES]


def capabilities_for_role(role: str) -> frozenset[str]:
    return ROLE_CAPABILITIES.get(role or "super_admin", ROLE_CAPABILITIES["super_admin"])


def admin_has_capability(role: str, capability: str) -> bool:
    caps = capabilities_for_role(role)
    if CONTENT_CAPABILITY_SUPER in caps:
        return True
    return capability in caps