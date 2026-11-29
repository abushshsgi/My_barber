# MySaloon — Private Media Security Release Candidate

**Status:** **READY FOR OWNER REVIEW — DO NOT DEPLOY OR MERGE TO PRODUCTION**  
**Canonical branch:** `release/private-media-security-rc`  
**RC HEAD:** `d8f5bca3` — *docs: record private media RC commit SHA*  
**Security baseline:** `d7aa3c27` — *Enforce server-side authorization for private Morf AI media paths*  
**Hardening commit:** `82ee714a` — grant-based signed URLs, face-history signing, +2 security tests  
**Compared to `origin/main`:** `9c241828` (2026-11-29 fetch)  

**Do not use:** `fix/private-media-authorization` (contaminated with Content Studio, Morf lifecycle, favorites, and unrelated CI — **never push or deploy from that branch**).

---

## Executive summary

| Item | Result |
| --- | --- |
| Severity | **High** — unauthenticated `/media/` access to Morf selfies, generations, scans |
| Release isolation | **Clean** — 3 commits, **14 files**, security-only delta vs `origin/main` |
| Automated security tests | **`media_store.tests` 22/22 OK** (local gate, 2026-11-29) |
| RC blocker (ephemeral bypass) | **Fixed** in `82ee714a` — cross-user HMAC without grant denied |
| Production gate | **Owner sign-off required** — staging smoke and live VPS SHA **not verified in this session** |

---

## 1. Release isolation (verified 2026-11-29)

### Commits on RC only (not on `main`)

| SHA | Subject |
| --- | --- |
| `d7aa3c27` | Enforce server-side authorization for private Morf AI media paths |
| `82ee714a` | Harden private media RC: grant-based signed URLs and release report |
| `d8f5bca3` | docs: record private media RC commit SHA |

### Files changed vs `origin/main...HEAD`

| Path | Role |
| --- | --- |
| `backend/media_store/private_auth.py` | Authorization (new) |
| `backend/media_store/private_signing.py` | HMAC + Redis grant cache (new) |
| `backend/media_store/media_urls.py` | Try-on + field signing helpers (new) |
| `backend/media_store/serve_helpers.py` | Prefix list |
| `backend/media_store/views.py` | 404 gate + private cache headers |
| `backend/media_store/tests/test_private_auth.py` | 16 security cases (new) |
| `backend/media_store/tests/test_serve_helpers.py` | Prefix / cache bucket cases |
| `backend/ai/serializers.py` | Signed generation + face `photo_url` |
| `backend/ai/views.py` | Try-on poll/job signing |
| `apps/user/src/lib/api-proxy.server.ts` | Private prefix deny + `no-store` on edge |
| `apps/user/src/lib/morf-ai-gallery.ts` | Guest localStorage drops unsigned `/media/` |
| `docs/MYSALOON_PRIVATE_MEDIA_SECURITY_*.md` | Release + technical reports |

**Excluded from this RC (confirmed absent from diff):** Content Studio, Hair Advisor intelligence, Morf generation lifecycle/favorites, admin/barber/mobile app changes, unrelated workflows.

### Contaminated branch warning

`git diff release/private-media-security-rc...fix/private-media-authorization` includes **hundreds of files** (CMS, Playwright, generation CRUD, favorites migration, etc.). Treat `fix/private-media-authorization` as **archive-only**; all deploy artifacts must come from `release/private-media-security-rc`.

---

## 2. Security verification

### Access matrix (automated + code audit)

| Scenario | Mechanism | Test / evidence |
| --- | --- | --- |
| Anonymous `GET /media/{private}` | `authorize_private_media_request` → deny | `test_unauthorized_private_media_denied`, `test_serve_media_returns_404_without_auth` |
| Owner Bearer JWT | `_user_owns_media_path` | `test_owner_bearer_allowed` |
| Other user JWT | Deny | `test_other_user_bearer_denied` |
| Valid `pmac` + `puid` + `pexp` (owner holds row) | HMAC over `rel\nuid\nexp` | `test_signed_query_authorizes` |
| Cross-user HMAC without DB ownership | Deny unless Redis grant | `test_cross_user_signed_query_denied_without_grant` |
| Ephemeral in-flight preview (no DB row yet) | `append_private_media_auth` → `record_private_media_grant` | `test_ephemeral_grant_via_append_auth` (LocMem cache) |
| Expired `pexp` | Deny | `test_expired_signed_query_denied` |
| Active `MorphAiLookShare` | Public read | `test_share_media_public_when_row_exists` |
| Revoked share (row deleted) | Deny | `test_revoked_share_media_denied` |
| Wallet receipts | **404** at `serve_media` (not wallet API) | `test_wallet_receipts_private` + `views.py` hard block |
| Salon covers | Public | `test_salon_cover_is_public`, `test_public_salon_cover` |
| Generation list API | URLs contain `pmac=` | `test_generation_api_urls_include_signature` |

### Private prefixes (`serve_helpers._PRIVATE_PREFIXES` + Nitro mirror)

`wallet/card_receipts/`, `ai-style/tryon-results/`, `ai-style/generations/`, `ai-style/uploads/`, `ai-style/tryon-jobs/`, `ai-style/history/`, `care/scans/`, `hair-advisor/scans/`, `hair-advisor/submissions/`, plus share bucket `ai-style/shares/` (share-row gate).

**Gap:** No dedicated automated HTTP tests per prefix for `care/`, `hair-advisor/`, `uploads/`, `tryon-jobs/` (same auth path as generations — acceptable for RC with owner staging smoke).

### Signature scope

- Message: `{rel}\n{user_id}\n{exp}` — **path cannot be swapped** without invalidating `pmac`.
- Verification uses **URL path `rel`**, not client-supplied path in query.
- `SECRET_KEY` rotation invalidates all outstanding tokens (document in deploy).

### Redis grant cache (`priv_media_grant:v1:{uid}:{rel}`)

| Property | Behavior |
| --- | --- |
| TTL | Same as `PRIVATE_MEDIA_URL_TTL_SECONDS` (default 3600s, clamp 60–86400) |
| Set | Only via `append_private_media_auth` / API signing |
| Multi-process | Shared when `CACHES` → Redis (`REDIS_URL`); **not** shared across LocMem workers (dev only) |
| Redis down | `record_*` / `_has_*` fail open on set, **fail closed** on verify (no grant → deny cross-user) |

### DEBUG / dev bypass audit

| Check | Result |
| --- | --- |
| `serve_media` registered | Always in `config/urls.py` (not DEBUG-gated) |
| `django-sys-admin/` | DEBUG-only — unrelated to `/media/` |
| CORS `ALLOW_ALL_ORIGINS` | DEBUG-only — does not bypass media auth |
| Deprecated nginx `mysaloon-user-cache.snippet` | **7d `proxy_cache` on `/media/`** — marked DEPRECATED; **must not** be re-enabled |

### Leakage audit (static)

| Vector | Finding |
| --- | --- |
| Analytics (`apps/user/src/lib/analytics.ts`) | No media URLs in payloads; `document.referrer` only (path-level) |
| Guest `localStorage` gallery | Drops `/media/` without `pmac=` (`morf-ai-gallery.ts`) |
| Server access logs | No middleware found that logs full query strings for media |
| Referrer | Images may use `referrerPolicy="no-referrer"` on salon carousels; signed URLs in DevTools remain **credential-like until `pexp`** |

---

## 3. Compatibility

### User web (this RC)

- Nitro proxy: private prefixes → **`Cache-Control: private, no-store, must-revalidate`** (no 7d edge cache on Morf paths).
- **Requires coordinated deploy:** API enforcing auth before unsigned clients refresh → deploy **user web first**, then backend within **≤15 minutes** (see §8).

### Mobile (store binaries — contract review, not device soak)

Evidence from `apps/mobile/src/api/media.ts`:

- `matchApiMedia` captures `/media/...` including **query string** (`(.+)$` on full URL).
- `withWidthParam` only mutates Pexels URLs — **does not strip `pmac`/`puid`/`pexp`** on private media.
- `presentTryOnImage` / `resolveMediaUrl` used for generations and try-on — passes through signed absolute URLs.

**Risk (unresolved):** No TestFlight/production soak on this RC SHA. Owner should spot-check: history, try-on poll, face album after staging deploy.

### Flows covered by tests (synthetic blobs only)

Generations, try-on card webp, shares, owner JWT, signed query, API generation list signing, public salon media.

### Known intentional breakage

Cached bookmarks / old unsigned `/media/` URLs → **404** until user re-fetches history or runs new try-on.

### AI regression (non-security)

```text
python manage.py test ai.tests
# Ran 24 tests — 1 failure (pre-existing: test_style_analyze_returns_suggestions salon_name None)
# Not introduced by RC diff (ai/ unchanged except signing in serializers/views)
```

---

## 4. Deployment readiness

### Repository / build artifacts (verified locally)

| Artifact | Command | Result |
| --- | --- | --- |
| Security suite | `python manage.py test media_store.tests` | **22/22 OK** |
| User production build | `npm run build -w user-web` | **OK** — `dist/client/version.json` `buildId=d8f5bca` |

### VPS / Railway (not verified live — owner actions)

| Item | Repo reference | Live status |
| --- | --- | --- |
| Nginx user vhost | `deploy/vps/nginx/mysaloon-user.conf` — `/media/` → Nitro `:3000`, **no** `proxy_cache` | **Not SSH-verified** |
| Nitro media routing | `apps/user/src/lib/api-proxy.server.ts` | Matches RC |
| Deployed SHAs | `deploy/vps/deploy-frontends.sh` → `/var/lib/mysaloon/deployed-sha` | **Record on server before deploy** |
| Backend path | `/var/www/mysaloon/source` (per backup script) | Railway vs VPS per env |

### Backup & rollback (use before production)

```bash
# On VPS (from deploy/vps/pre-release-backup.sh):
sudo bash deploy/vps/pre-release-backup.sh
# Captures: deployed-sha, frontend/backend git SHAs, user dist tarball, content_seo dump
```

**Rollback order:** (1) Redeploy previous Railway backend revision, (2) redeploy previous user Nitro dist from backup tarball if proxy changed, (3) document incident. Do **not** leave mixed versions >15 min (unsigned URLs on old backend + strict Nitro, or opposite).

### CDN / cache hygiene

- Active `mysaloon-user.conf` does not cache `/media/` at nginx.
- Historical **7d** edge cache possible only if deprecated snippet was ever enabled — after deploy, spot-check incognito private URL returns **404** without query; consider short maintenance window.
- Public salon/hairstyle assets may still cache at Nitro (`PUBLIC_MEDIA_CACHE_SECONDS`) — **intentional**; private paths overridden to `no-store`.

### Safest deploy order (from compatibility analysis)

1. Tag `d8f5bca3` (or newer RC-only commit).
2. Run `pre-release-backup.sh`.
3. Deploy **`apps/user` only** (`deploy-frontends.sh user`) from RC.
4. Within **15 min**, deploy **backend** from same SHA (Railway / VPS backend script).
5. Smoke (staging first): synthetic try-on, generation list `pmac=`, incognito private 404, public salon 200.

**Scope exclude:** admin, barber, mobile store release, Content Studio, Hair Advisor, Morf lifecycle.

---

## 5. Release gate — exact results (2026-11-29)

| Gate | Result |
| --- | --- |
| Diff isolation vs `origin/main` | **PASS** — 14 files, no contamination |
| `media_store.tests` | **PASS** — 22/22 |
| `ai.tests` full module | **PARTIAL** — 23/24 (1 legacy failure unrelated to media) |
| `user-web` production build | **PASS** |
| Staging / production authenticated smoke | **NOT RUN** (owner approval required) |
| Live VPS SHA + nginx audit | **NOT RUN** (no production SSH in gate session) |
| Mobile device soak | **NOT RUN** — contract review only |
| Playwright Morf E2E | **NOT RUN** on this branch |

### Unresolved risks before production

1. **Mixed-version window** — must be ≤15 min with monitoring.
2. **`SECRET_KEY` rotation** during deploy invalidates all in-flight signed URLs.
3. **Redis availability** — ephemeral studio previews fail closed without grant; core owner-held media still works via JWT/DB.
4. **Old unsigned URLs** in user bookmarks / CDN — user-visible broken images until refresh.
5. **Mobile** — query preservation verified in source only; no on-device validation.
6. **Prefix coverage** — hair-advisor / care rely on shared auth path without dedicated tests.

---

## 6. Overlap with other trains (coordination)

| Train | Branch | Relationship to this RC |
| --- | --- | --- |
| Private media (this RC) | `release/private-media-security-rc` | **Deploy first** |
| Content Studio | `feat/admin-content-studio-p0` | **After** — not in RC diff |
| Morf lifecycle | `feat/morf-ai-generation-backend` | **After** — weaker signing on tip; do not merge for hotfix |
| Ecosystem quality | `feat/morf-ai-ecosystem-quality` | Source audit branch |

Multi-agent coordination doc: see stash / `main` tip if needed — not shipped on this RC branch.

---

## 7. Canonical authorization & signing (reference)

| Layer | Responsibility |
| --- | --- |
| `media_store/private_auth.py` | JWT owner, staff/admin, active share, signed query |
| `media_store/private_signing.py` | HMAC `pmac`; Redis grant for ephemeral paths |
| `media_store/views.py` | Private → **404** if unauthorized |
| `ai/serializers.py` | Signed generation + `AiStyleHistoryEntry.photo_url` |
| `ai/views.py` | `sign_tryon_payload_urls` on poll/job responses |
| `apps/user/.../api-proxy.server.ts` | Private prefix list + `no-store` |

---

## 8. Coordinated deploy checklist (production — **blocked**)

- [ ] Owner reviewed RC diff (`git diff origin/main...release/private-media-security-rc`)
- [ ] `pre-release-backup.sh` completed; `BACKUP_DIR` recorded
- [ ] Staging smoke passed (synthetic media)
- [ ] Live deployed SHAs documented pre/post
- [ ] **Explicit production deploy approval** (name + date)
- [ ] No deploy from `fix/private-media-authorization`

**STOP:** No merge to `main`, no Railway/VPS production deploy until checklist signed.

---

## 9. Test evidence (reproducible)

```bash
cd backend
export MYSALOON_FORCE_SQLITE_TESTS=1
python manage.py test media_store.tests -v 2
# Ran 22 tests — OK (2026-11-29 local gate)
```

```bash
npm run build -w user-web
# buildId=d8f5bca in dist/client/version.json
```

---

## Related documents

- [MYSALOON_PRIVATE_MEDIA_SECURITY_REPORT.md](./MYSALOON_PRIVATE_MEDIA_SECURITY_REPORT.md) — technical detail at `d7aa3c27`  
- Morf ecosystem quality report on `feat/morf-ai-ecosystem-quality` (finding source)