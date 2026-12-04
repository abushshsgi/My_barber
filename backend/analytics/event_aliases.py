"""Map GA4-style public names to internal first-party event names."""

from __future__ import annotations

CLIENT_EVENT_ALIASES: dict[str, str] = {
    "sign_up": "registration_completed",
    "login": "login_completed",
    "view_style": "hairstyle_model_view",
    "tryon_started": "ai_generation_requested",
    "tryon_completed": "ai_generation_completed",
    "tryon_failed": "ai_generation_failed",
    "begin_checkout": "payment_initiated",
    "purchase": "subscribe_clicked",
    "booking_started": "catalog_opened",
    "booking_completed": "payment_confirmed",
}


def normalize_client_event_name(name: str) -> str:
    return CLIENT_EVENT_ALIASES.get(name, name)