# MYSALOON — Morf AI Generation Lifecycle Backend Report

**Date:** 2026-11-29  
**Branch:** `feat/morf-ai-generation-backend`  
**Commit:** `58f87ab9`  
**Checkpoint:** Morf AI ecosystem quality (`feat/morf-ai-ecosystem-quality`)  
**Deploy:** **DO NOT DEPLOY**

---

## Executive summary

Backend implements **persisted generation favorites**, **owner-scoped per-generation delete**, **reference-safe media cleanup**, **private Morf media authorization** (coordinate with `fix/private-media-authorization`), **HTTP 429 queue retry cap fix**, and **aligned web/mobile API types**. Tests mock providers — **no paid AI**. Production deployment not performed.

---

## API contract (web + mobile)

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/v1/ai/generations/` | History; `?favorites=true` |
| `GET` | `/api/v1/ai/generations/{id}/` | Owner only |
| `PATCH` | `/api/v1/ai/generations/{id}/` | `{ "is_favorite": bool }` |
| `DELETE` | `/api/v1/ai/generations/{id}/` | Owner only; safe media |
| `POST` | `/api/v1/ai/style-tryon/{job_id}/` | `action=cancel\|retry` (unchanged) |

Response fields include `is_favorite`, `favorited_at`, and **signed** `before_url` / `after_url` for authenticated clients.

---

## Private media

- `media_store/private_auth.py` + `private_signing.py`
- `GET /media/ai-style/generations/...` returns **404** without JWT owner or valid `puid`/`pexp`/`pmac` query
- Look shares remain public when a `MorphAiLookShare` row exists

---

## Queue retry root cause & fix

**Cause:** `TRYON_MAX_RETRIES=3` in tests capped HTTP **429** at 3 provider attempts; tests expect unlimited 429 within `TRYON_RATE_LIMIT_MAX_RETRIES` (default 12).

**Fix:** `_provider_retry_cap()` uses `max(max_attempts, TRYON_RATE_LIMIT_MAX_RETRIES)` for status 429. Manual `retry` resets `provider_attempt_count`.

**Verified:**

```text
pytest ai/test_tryon_queue.py::TryOnReliableQueueTests::test_http_429_keeps_retrying_past_attempt_cap
pytest ai/test_tryon_queue.py::TryOnReliableQueueTests::test_provider_retry_limit_is_http_attempts_only
```

---

## Hairstyles & accounting

- **62** hairstyles: `HairstyleApiTests.test_hairstyles_list_returns_seed_catalog`
- **Women filtered count 0** until published assets (`audience=women`)
- Flash try-on / subscription logic unchanged (`subscriptions/test_flash_tryon.py`); enqueue dedupe + cancel releases flash reservation

---

## Migration

`ai/migrations/0038_morphaigenerationentry_favorite.py` — `is_favorite`, `favorited_at`, index `(user, is_favorite, -favorited_at)`.

---

## Local verification (SQLite)

```powershell
$env:DATABASE_URL="sqlite:///./test_morf_gen.sqlite3"
cd backend
python manage.py migrate
pytest ai/test_generation_lifecycle.py ai/test_tryon_queue.py -k "429 or provider_retry_limit" -q
```

Run `test_tryon_queue.py` **alone** when mixing with `TestCase` modules to avoid pytest-django `django_db` flakes on `SimpleTestCase`.

---

## Git

Pushed: `origin/feat/morf-ai-generation-backend`. Merge after review with private-media branch before production.