# MySaloon — Private Media Security Release Candidate

**Status:** **READY FOR OWNER REVIEW — DO NOT DEPLOY TO PRODUCTION**  
**Branch:** `release/private-media-security-rc` (from `fix/private-media-authorization`)  
**Baseline:** `d7aa3c27` — *Enforce server-side authorization for private Morf AI media paths*  
**RC commit:** `82ee714a` — grant-based signed URL verification, face-history signing, serializer fix, +2 security tests  

---

## Executive summary

| Item | Result |
| --- | --- |
| Severity | **High** — unauthenticated `/media/` access to Morf selfies, generations, scans |
| Canonical implementation | **`release/private-media-security-rc`** (not `feat/morf-ai-generation-backend`) |
| Automated tests | **22/22 passed** (`media_store.tests`) |
| RC blocker fixed | Removed **ephemeral-prefix bypass** that allowed cross-user HMAC on known paths |
| Production gate | **Explicit owner approval required** (this document) |

---

## 1. Overlap with `feat/morf-ai-generation-backend`

| Area | `fix/private-media-authorization` / RC | `feat/morf-ai-generation-backend` |
| --- | --- | --- |
| `private_auth.py` / `private_signing.py` | **Canonical** — full auth + signing | Same core modules (minor newline diffs) |
| `serve_helpers` private prefixes | Extended (`history`, `shares`, hair-advisor, care) | Subset only |
| `views.serve_media` | **404 gate** + `no-store` private cache | Auth gate **weaker** `Cache-Control: private, max-age=3600` |
| `ai/views.py` try-on signing | **`_sign_tryon_media_for_user`** on poll/preview | Signing **removed** from try-on responses |
| `media_urls.py` | Present + RC `sign_authenticated_field_url` | Present (try-on helper only) |
| Nitro `api-proxy.server.ts` | Full private prefix list + **`no-store`** | Reduced prefixes + **edge cache 1h** on private |
| Regression tests | **`test_private_auth.py` (16 cases)** | Tests **deleted** on branch tip |
| Non-security payload | **Excluded** (no CMS / favorites lifecycle) | Bundles Content Studio, generation CRUD, CI |

**Decision:** Merge security only from this RC. Reconcile Morf generation lifecycle **after** this hotfix, not in the same deploy.

---

## 2. Canonical authorization & signing

| Layer | Responsibility |
| --- | --- |
| `media_store/private_auth.py` | JWT owner, staff/admin, active `MorphAiLookShare`, signed query |
| `media_store/private_signing.py` | HMAC `pmac` = `SHA256(rel + uid + exp)`; TTL `PRIVATE_MEDIA_URL_TTL_SECONDS` (default 3600) |
| **RC:** grant cache | `priv_media_grant:v1:{uid}:{rel}` set only when API calls `append_private_media_auth` (studio / in-flight preview) |
| `media_store/views.py` | Private path → **404** if unauthorized (no enumeration) |
| `ai/serializers.py` | Signed `before_url` / `after_url`; RC signs `AiStyleHistoryEntry.photo_url` |
| `ai/views.py` | Signs `preview_image` / job payloads via `media_urls.sign_tryon_payload_urls` |
| `apps/user/.../api-proxy.server.ts` | Private prefix deny-list; forces `no-store` on private `/media/` proxied GET |

**Revocation:** Delete generation/share rows → ownership fails → signed URL expires at `pexp`. Share removal immediately blocks anonymous access.

**Refresh:** Clients must re-fetch list/job APIs; tokens are not refreshable without a new API response.

---

## 3. Private media prefixes (verified)

| Prefix | Access |
| --- | --- |
| `wallet/card_receipts/` | **404** on `serve_media` (wallet API only) |
| `ai-style/generations/` | Owner JWT or valid signed query |
| `ai-style/tryon-results/` | Owner / TryOnTask / grant after API sign |
| `ai-style/tryon-jobs/` | Owner JWT or signed query |
| `ai-style/uploads/` | Private; blocked without auth |
| `ai-style/history/` | Owner + signed `photo_url` from API |
| `ai-style/shares/` | Public **iff** `MorphAiLookShare` row exists |
| `care/scans/` | Owner JWT / signed query |
| `hair-advisor/scans/`, `hair-advisor/submissions/` | Owner JWT / signed query |

**Public unchanged:** `salons/`, `barbers/`, `avatars/`, catalog `hairstyles/**`, `care/products/` (non-scan).

---

## 4. Nginx, Nitro, CDN audit

| Hop | Risk | RC mitigation |
| --- | --- | --- |
| `deploy/vps/nginx/mysaloon-user.conf` `location ^~ /media/` | Proxy-only; **no** `proxy_cache` | OK — relies on API `Cache-Control` |
| Deprecated `mysaloon-user-cache.snippet` | **`proxy_cache_valid 200 7d`** on `/media/` | **Do not enable** for private Morf paths |
| Nitro user proxy | Could cache public `/media/salons/*` | Private paths overridden to **`private, no-store, must-revalidate`** + `Pragma: no-cache` |
| Admin SPA `/media/` | Proxied to API without edge cache | OK for private (API auth) |
| Railway / API direct | Clients may hit `api.mysaloon.uz/media/` | Auth enforced at Django; mobile uses full signed URL from API |

**Bypass check:** No nginx rule serves Morf private paths without hitting Django. Catalog regexes under `/ai-style/*.webp` target **static marketing assets**, not `/media/ai-style/*`.

---

## 5. Signed URL scope, expiration, leakage

| Control | Detail |
| --- | --- |
| Scope | Token bound to **exact** `rel`, `puid`, `pexp` |
| Expiration | Default 3600s; clamp 60–86400s via env |
| Cross-user | **RC:** HMAC for user B on user A’s path **denied** without grant |
| Analytics | `apps/user/src/lib/analytics.ts` — **no** media URLs in event payloads |
| GA / page_view | Path only; query stripped in normal navigation |
| Server logs | No dedicated middleware logging full request URL with query |
| Client persistence | Guest gallery drops unsigned `/media/` (`morf-ai-gallery.ts`); signed OK |

**Operational note:** Signed URLs in browser devtools/network are expected; treat as secrets until `pexp`.

---

## 6. Guest selfie & signed URL persistence

| Store | Behavior |
| --- | --- |
| Guest `localStorage` gallery | `data:` previews or **signed** `/media/` only |
| Logged-in Morf history | Server list; images via signed API fields |
| Face history API | RC signs `photo_url` on `GET` history |
| Try-on sync | `persist_tryon_generation` before response → DB ownership |
| Async jobs | `_save_result_photo` before client poll |

---

## 7. Client compatibility (synthetic / contract)

| Client | Backend-first alone? | Required pairing |
| --- | --- | --- |
| **User web** (this RC) | **No** — broken images if API enforces auth before Nitro ship | Deploy **user web then backend** in one window (≤15 min) |
| **Mobile** (current store) | **Partial** — works if app uses **full API URL** incl. query | No binary change if not stripping query; re-open app after deploy |
| **Old cached unsigned URLs** | **Broken** (intentional) | Users refresh history / run new try-on |
| Morf viral share | Unsigned OK when share row exists | Unaffected |
| SEO / Explore catalog | Public media | Unaffected |

**Flows verified via tests (synthetic blobs only):** anonymous deny, owner JWT, other-user deny, signed grant, expired `pexp`, share active/revoked, generation API returns `pmac`, salon cover public.

**Not run in this RC:** live Playwright against production; manual mobile TestFlight soak.

---

## 8. Coordinated deploy & rollback (production)

### Scope

- **Include:** Railway/backend, `apps/user` Nitro on VPS  
- **Exclude:** CMS Content Studio, Hair Advisor UI/backend intelligence, Morf lifecycle/favorites, admin/barber apps  

### Preconditions

- Redis available (`REDIS_URL`) — grant cache + existing try-on queue  
- `SECRET_KEY` stable (rotating invalidates all outstanding `pmac`)  

### Deploy sequence (minimize transition)

1. **Tag** RC commit; announce maintenance window.  
2. **Build & deploy user web** from `release/private-media-security-rc` (`apps/user` only).  
3. **Within 15 minutes**, deploy **backend** (Railway) from same commit.  
4. **Smoke (synthetic / staging first):**  
   - Logged-in try-on → preview loads  
   - `GET /api/v1/ai/generations/` → URLs contain `pmac=`  
   - Incognito `GET /media/ai-style/generations/...` (no query) → **404**  
   - Public salon cover → **200**  
5. Monitor `/media/ai-style/*` 404 rate 24h.  

### Rollback

1. Redeploy **previous backend** revision (unsigned media served again).  
2. Redeploy **previous user** Nitro build if proxy headers changed.  
3. Document incident; keep RC branch for re-attempt.

---

## 9. Test evidence

```text
python manage.py test media_store.tests
# Ran 22 tests — OK
```

Includes: cross-user signed query denial, ephemeral grant via `append_private_media_auth`, expired signature, share revocation, API generation signing.

---

## 10. Approval checklist

- [ ] Owner reviewed diff: `media_store`, `ai/serializers.py`, `ai/views.py`, `apps/user/src/lib/api-proxy.server.ts`, `morf-ai-gallery.ts`  
- [ ] Staging smoke completed  
- [ ] **Explicit production deploy approval** recorded  
- [ ] No unrelated features in deploy artifact  

**STOP:** Do not proceed to production until the approval box is signed off.

---

## Related documents

- [MYSALOON_PRIVATE_MEDIA_SECURITY_REPORT.md](./MYSALOON_PRIVATE_MEDIA_SECURITY_REPORT.md) — technical detail at `d7aa3c27`  
- Morf ecosystem quality report (finding source) on `feat/morf-ai-ecosystem-quality`