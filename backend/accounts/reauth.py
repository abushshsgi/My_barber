from django.core.cache import cache

_TTL_SECONDS = 10 * 60


def _key(user_id: int) -> str:
    return f"reauth:{user_id}"


def mark_reauth(user_id: int) -> None:
    cache.set(_key(user_id), "1", _TTL_SECONDS)


def clear_reauth(user_id: int) -> None:
    cache.delete(_key(user_id))


def reauth_is_fresh(user_id: int) -> bool:
    return cache.get(_key(user_id)) == "1"
