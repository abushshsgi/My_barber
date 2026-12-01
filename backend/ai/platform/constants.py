from __future__ import annotations

FEATURE_TRYON = "tryon"
FEATURE_ANALYZE = "analyze"
FEATURE_FACE_CHECK = "face_check"
FEATURE_CHAT = "chat"
FEATURE_STUDIO = "studio"
FEATURE_CONTENT_STUDIO = "content_studio"
FEATURE_HAIR_ADVISOR = "hair_advisor"

AI_FEATURES: tuple[str, ...] = (
    FEATURE_TRYON,
    FEATURE_ANALYZE,
    FEATURE_FACE_CHECK,
    FEATURE_CHAT,
    FEATURE_STUDIO,
    FEATURE_CONTENT_STUDIO,
    FEATURE_HAIR_ADVISOR,
)

MORPH_KIND_MAP: dict[str, str] = {
    FEATURE_TRYON: "tryon",
    FEATURE_ANALYZE: "analyze",
    FEATURE_FACE_CHECK: "face_check",
    FEATURE_CHAT: "chat",
    FEATURE_STUDIO: "studio",
}