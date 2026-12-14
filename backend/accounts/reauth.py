"""Short-lived proof that the current user just confirmed their identity."""

from django.core.cache import cache

REAUTH_TTL_SECONDS = 10 * 60


def _key(user_id: int) -> str:
    return f"account_reauth:{user_id}"


def mark_reauth(user_id: int) -> None:
    try:
        cache.set(_key(user_id), "1", REAUTH_TTL_SECONDS)
    except Exception:
        return


def reauth_is_fresh(user_id: int) -> bool:
    try:
        return cache.get(_key(user_id)) == "1"
    except Exception:
        return False


def clear_reauth(user_id: int) -> None:
    try:
        cache.delete(_key(user_id))
    except Exception:
        return
