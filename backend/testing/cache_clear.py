"""Clear response cache between tests (salon list uses 45s TTL)."""

from django.core.cache import cache

from config.api_cache import bust_prefix


def clear_http_response_cache() -> None:
    cache.clear()
    bust_prefix("salons_list")
    bust_prefix("salons_nearby")
    try:
        cache.delete("barbers:publicly_visible_ids:v1")
    except Exception:
        pass