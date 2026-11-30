# MySaloon — Private Media Authorization & User Privacy (P0)

**Date:** 2026-11-29  
**Branch:** `fix/private-media-authorization`  
**Source audit:** [MYSALOON_MORF_AI_ECOSYSTEM_QUALITY_REPORT.md](./MYSALOON_MORF_AI_ECOSYSTEM_QUALITY_REPORT.md) on branch `feat/morf-ai-ecosystem-quality` (file may not exist on `main` until that branch merges).  
**Deploy / merge:** **DO NOT** without owner approval.

---

## Executive summary

**Severity:** **High** — Morf try-on selfies, generation history, and related `/media/` paths were reachable without authentication; edge caches only saw `Cache-Control: private`, which is not authorization.

**Status:** **Fixed on isolated branch** — server-side gate in `serve_media`, HMAC-scoped query tokens for `<img>` / download, JWT owner checks, explicit share handling, regression tests **20/20** pass.

---

## Root cause

`serve_media` (`backend/media_store/views.py`) served any `StoredMedia` row when the URL was known. Sensitive prefixes were classified “private” for **cache headers only** (`Cache-Control: private`), not for access control. API-layer job isolation (`get_tryon_job`) did not protect direct `/media/` fetches.

---

## Affected paths (verified)

| Prefix | Risk | Mitigation |
| --- | --- | --- |
| `ai-style/generations/` | Cross-user try-on history leak | Owner JWT + signed `pmac` / `puid` / `pexp` |
| `ai-style/tryon-results/` | Ephemeral provider outputs | HMAC token on API responses; owner DB linkage |
| `ai-style/tryon-jobs/` | Input/result photos | Owner JWT + signing |
| `ai-style/history/` | Face scan selfies | Owner JWT + signing |
| `ai-style/uploads/` | Reserved / future uploads | Blocked without auth |
| `ai-style/shares/` | Viral links | **Public only** if `MorphAiLookShare` row exists |
| `wallet/card_receipts/` | Payment receipts | Still **404** at `/media/` (signed wallet API only) |
| `care/scans/`, `hair-advisor/*` | User scans | Owner JWT + signing |

**Unchanged (public):** `salons/`, `barbers/`, `avatars/`, `care/products/`, static `hairstyles/**` catalog, published salon covers.

---

## Implementation

| Component | Change |
| --- | --- |
| `media_store/private_auth.py` | Authorization: JWT owner, admin, active look-share, signed query |
| `media_store/private_signing.py` | HMAC `pmac` scoped to `rel + user + exp` (`PRIVATE_MEDIA_URL_TTL_SECONDS`) |
| `media_store/views.py` | Deny private paths with **404** (no enumeration); `no-store` cache on private bytes |
| `ai/serializers.py` | Signed generation `before_url` / `after_url` for authenticated list |
| `ai/views.py` | Sign `preview_image` / `views` on try-on & studio responses |
| `apps/user/src/lib/api-proxy.server.ts` | Expanded private prefix list; `no-store` on private `/media/` |
| `apps/user/src/lib/morf-ai-gallery.ts` | Guest `localStorage` no longer persists unsigned `/media/` URLs |

---

## Exposure (synthetic verification)

Using isolated SQLite fixtures only (no production data):

- Anonymous `GET /media/{generation}` → **404**
- Other user Bearer JWT → **denied**
- Owner Bearer JWT → **200**
- Signed URL (`pmac` valid) → **200**
- Expired `pexp` → **denied**
- Active `MorphAiLookShare` → **200** anonymous; deleted share row → **denied**
- Public `salons/covers/*` → **200** anonymous

Live production crawl of real user media was **not** performed.

---

## Compatibility & clients

| Consumer | Notes |
| --- | --- |
| Web `<img src="/media/...">` | Requires signed query from API (generations, try-on, job poll) |
| Mobile | Same API contracts; ensure using signed URLs from responses |
| Morf share landing | Unsigned share media OK when share row exists |
| SEO / static catalog | Unaffected |

**Breaking:** Hard-coded or bookmarked unsigned generation URLs stop working (intentional).

---

## CDN / Nginx

- User app proxies `/media/` to API; private responses now `private, no-store`.
- Deprecated `mysaloon-user-cache.snippet` still documents risky `proxy_cache_valid` — **do not** enable edge cache for private Morf paths until cache keys include auth.

---

## Browser persistence audit

| Store | Behavior |
| --- | --- |
| Guest `mysaloon.morphAi.generations:guest` | Keeps `data:` previews or **signed** `/media/` only |
| Logged-in gallery | In-memory + server `GET /ai/generations/` (unchanged) |
| Face history (`face-profile.ts`) | Session map + URL-only local cache; selfies not auto-uploaded without POST |

---

## Tests

```
python manage.py test media_store.tests.test_private_auth media_store.tests.test_serve_helpers
# 20 passed
```

Covers: anonymous, owner, other-user, expired signature, public salon, share active/revoked, API signed URLs.

---

## Urgent release plan (owner)

1. **Review** this branch + diff on `media_store` / `ai/views.py` / Nitro proxy.
2. **Stage** behind flag optional: set `PRIVATE_MEDIA_URL_TTL_SECONDS` (default 3600) if shorter mobile session needed.
3. **Deploy backend first**, then user web (signed URL consumers).
4. **Smoke:** logged-in try-on → history image loads; incognito raw `/media/ai-style/generations/...` → 404.
5. **Monitor** 404 rate on `/media/ai-style/*` for 24h.
6. **Do not merge to `main`** until sign-off.

---

## Related reports

- Morf AI Ecosystem Quality Report (`feat/morf-ai-ecosystem-quality`) — original finding (§ Security)
- Wallet receipts pattern: `WalletCardReceiptView` + blocked `serve_media` path