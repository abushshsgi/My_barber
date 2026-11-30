# MySaloon — Private Media Security Release Candidate

**Status:** **BLOCKED — NOT READY FOR DEPLOYMENT APPROVAL** (see §11)  
**Canonical branch:** `release/private-media-security-rc`  
**Release candidate SHA (deploy tag):** `3a0f19df` — *Record isolated Redis acceptance and RESP2 for Redis 3.x*  
**Verification doc tip:** `9355fe18` — *§14 security-release verification agent (2026-11-30)*  
**Prior deploy pin:** `689a60ba` (SHA-pinned deploy scripts) · **RC security implementation:** `d8f5bca3` · **Baseline:** `d7aa3c27` · **Hardening:** `82ee714a`  
**Compared to `origin/main`:** `9c241828` (2026-11-30 fetch) · **Production VPS (live):** user `7c22e117` / backend `3caad448` · **Production Redis:** **`7.0.15`** @ `127.0.0.1:6379` (read-only SSH, §14.1)  
**Local preflight (2026-11-30, compatibility gate):** real Redis acceptance **13/13 PASS** · `media_store.tests` **38/38 OK** (Redis `db15` @ `127.0.0.1:6380`, **3.0.504** — *compatibility only, not prod version*) · mobile contract **`test_match_api_media_keeps_query` OK** · **38/13 suites not re-run** after `9355fe18` (docs-only delta)

**Do not use:** `fix/private-media-authorization` (contaminated with Content Studio, Morf lifecycle, favorites, and unrelated CI — **never push or deploy from that branch**).

**Stop:** No merge to `main`, no Railway/VPS production deploy until §8 checklist is signed.

---

## Executive summary

| Item | Result |
| --- | --- |
| Severity | **High** — unauthenticated `/media/` access to Morf selfies, generations, scans |
| Release isolation | **Clean** — 3 commits, **14 files**, security-only delta vs `origin/main` |
| Automated security tests | **`media_store.tests` 38/38 OK** incl. staging smoke (2026-11-29) |
| Isolated staging (synthetic users/media) | **PASS** — all private prefixes, grants, flows (§10) |
| RC blocker (ephemeral bypass) | **Fixed** in `82ee714a` — cross-user HMAC without grant denied |
| Production live SHA vs RC | **Not deployed** — VPS on `7c22e117` / backend `3caad448` (§10.3) |
| Production gate | **Blocked** — §11 gates not satisfied |
| Preflight verdict (2026-11-30) | **BLOCKED** — CI on `main`, fresh DB backup, owner sign-off |

---

## 11. Final production preflight (2026-11-30)

**Verdict:** **BLOCKED — NOT READY FOR DEPLOYMENT APPROVAL**

Do **not** merge, deploy, or weaken authorization. RC implementation at `0b533658` is **accepted for staging**; production gates below are **not** satisfied.

### 11.1 Preflight task matrix

| # | Task | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Verify production frontend & backend SHAs | **PASS** | VPS SSH: `deployed-sha` + `/opt/mysaloon/Mybarber` → **`7c22e117`**; `/var/www/mysaloon/source` → **`3caad448`**; live `version.json` → **`buildId=7c22e11`** (matches `7c22e117`). RC **`0b533658`** not deployed. |
| 2 | Compare RC vs `origin/main` & live backend | **PASS** | `git diff --stat origin/main...0b533658` → **15 files**, +1403 / −38, security-only. Live backend **lacks** `media_store/private_signing.py` (grant HMAC not in prod). |
| 3 | Authorization with real Redis, multi-process | **PASS** (pre-prod) | `backend/scripts/run_private_media_redis_acceptance.py` on **isolated** `redis://127.0.0.1:6380/15` (not production): **13/13** incl. cross-process subprocess workers, TTL, revoke, namespace/db isolation, fail-closed verify. `media_store.tests` **38/38** with same Redis. **Post-deploy:** repeat on VPS with synthetic keys only. |
| 4 | Grant expiry, revocation, worker isolation, URL refresh | **PASS** (synthetic) | §10.1 + `test_expired_signed_query`, grant delete, generation list re-signs `pexp`, try-on poll signing. |
| 5 | Anonymous & cross-user denial (synthetic) | **PASS** | Full prefix matrix §10.1; prod GET synthetic private → **404** (`curl` 2026-11-30). |
| 6 | Authorized owner via Nitro + Django | **PASS** (staging) | Django owner Bearer + signed query **200** in smoke tests. Nitro `resolveUpstreamUrl` preserves **`url.search`** (`pmac`/`puid`/`pexp`). Live Nitro still pre-RC headers (§11.4). |
| 7 | Mobile signed URL contract & expiry | **BLOCKED (device)** | `StagingMobileSignedUrlContractTests` **PASS** (Django). `resolveMediaUrl` preserves `/media/...?pmac=` paths (no width strip on private URLs). **No Android SDK / adb / emulator** on release workstation (2026-11-30) — physical device soak not run. |
| 8 | Cache headers & proxy behavior | **AUDIT PASS / LIVE GAP** | RC: Django `_apply_cache_headers` → `private, no-store`; Nitro `applyPublicCacheHeaders` → same for private prefixes. **Live:** `GET https://mysaloon.uz/media/ai-style/generations/synthetic-staging-rc-nonexistent.jpg` → **404** + **`Cache-Control: private, max-age=3600`** (pre-RC). Nginx: **no** `proxy_cache` on `/media/`. |
| 9 | Invalidate cached private responses? | **ADVISORY** | Nginx edge cache **off**. Risk: **browser / intermediate** may retain **1h** private 404 or (pre-fix) unsigned 200 bookmarks. After deploy: expect broken unsigned URLs until refresh; optional short comms window. **No CDN purge required** if deprecated snippet stayed disabled. |
| 10 | Signed URLs / credentials in logs & analytics | **PASS** (static) | `private_auth` logs JWT failures at **debug** only. `analytics.ts` strips `password|token|…`; no media URL fields. No middleware logging full media query strings found. |
| 11 | Fresh full PostgreSQL backup + checksum | **PENDING** | Script updated: `postgres-full.dump` + `checksums.sha256` + `pg_restore -l` list (§14.3). Last verified dump: `release-20261128-192013`. **`release-20261129-143119`** omitted dump — run script on **day of deploy**. |
| 12 | Frontend rollback artifacts & backend rollback | **PASS** (artifacts) | `release-20261129-143119`: `user-dist.tar.gz` (sha256 **`787b18ac…`**), SHAs, `version.json`. Backend rollback: restore prior git + `systemctl restart mysaloon.service`; frontend: restore tarball + `deploy-frontends.sh` / `mysaloon-user` restart. |
| 13 | Exact release SHA after Main CI recovery | **PENDING** | **Deploy pin:** `MYSALOON_DEPLOY_SHA=3a0f19df` (code) · **branch tip:** `9355fe18` (docs). **`origin/main` @ `9c241828`** — CI still [**failure**](https://github.com/abushshsgi/My_barber/actions/runs/46249019380) (API re-poll 2026-11-30). **Merge RC → green `main` → deploy merge SHA** (may differ from `3a0f19df` if additional commits land). |
| 14 | Deploy scripts — SHA pin & scope | **PASS** (WIP patch) | Scripts had silent **`git pull origin/main`** / **`git pull --ff-only`** (could deploy wrong SHA vs RC). **Fix (local):** `MYSALOON_DEPLOY_SHA` → `git checkout --detach` + verify in `deploy-backend.sh`, `deploy-frontends.sh`, `.github/workflows/deploy-vps.yml`. Still **no** Content Studio hooks. **Production today** remains `7c22e117` / `3caad448` until owner-approved deploy. |
| 15 | Coordinated user-first + backend deploy | **PLAN READY** | Order unchanged: backup → **`deploy-frontends.sh user`** @ **`0b533658`** → within **≤15 min** → **`deploy-backend.sh`** @ **same SHA** → smoke §10. Mixed window: strict Nitro + unsigned backend breaks images; backend-first + old Nitro leaves weak cache headers on 404. |

### 11.2 Blockers (must clear for READY)

1. **Owner explicit production deploy approval** (name + date) — §8 unchecked.  
2. **`main` CI green** — latest push **`9c241828`** failed ([Actions run 1490](https://github.com/abushshsgi/My_barber/actions/runs/46249019380)); RC not yet on `main`.  
3. **Fresh full PostgreSQL backup** with checksum + `pg_restore -l` on the backup taken **immediately before** deploy (`deploy/vps/pre-release-backup.sh` — script ready; **VPS execution** still required).  
4. **Mobile device spot-check** (history, try-on poll, face album) — **blocked:** no emulator/SDK on workstation; contract tests only.  
5. **Post-deploy:** re-run Redis acceptance on **VPS Redis** with synthetic `priv_media_grant:v1:…` keys only (pre-prod isolated Redis **PASS** — §12).  
6. **Merge RC → `main`** after CI fix (includes `689a60ba` deploy pins + Redis harness).  
7. **`main` baseline:** security diff vs `origin/main` ≠ production upgrade until VPS/Railway check out approved merge SHA.

### 11.3 Release SHA & CI note

| Artifact | SHA |
| --- | --- |
| Deploy from branch | `release/private-media-security-rc` |
| Tag / record | **`3a0f19df`** (deploy with `MYSALOON_DEPLOY_SHA=3a0f19df`) |
| Branch tip (verification docs) | **`9355fe18`** |
| `origin/main` (pre-merge) | `9c241828` |
| Production user / backend | `7c22e117` / `3caad448` |
| Production Redis (`6379`) | **`7.0.15`** (VPS read-only SSH) |

**CI gap:** `.github/workflows/ci.yml` does **not** run `media_store.tests`; add before or with merge so regressions are gated.

### 11.4 Production proxy snapshot (2026-11-30)

```text
GET https://mysaloon.uz/media/ai-style/generations/synthetic-staging-rc-nonexistent.jpg
→ HTTP 404
→ Cache-Control: private, max-age=3600   # pre-RC; RC user deploy should emit private, no-store
```

After RC user deploy, re-run this check; expect **`private, no-store, must-revalidate`**.

### 11.5 Pre-deployment gates vs post-deployment smoke

**Pre-deployment (must pass before owner approval / merge / deploy):**

| Gate | Status |
| --- | --- |
| RC security-only diff vs `origin/main` | **PASS** — 15 files |
| `media_store.tests` (SQLite + real Redis cache) | **PASS** — 38/38 |
| Isolated real Redis grant matrix | **PASS** — 13/13 (§12) |
| Mobile unit/contract (no device) | **PASS** |
| `main` CI green on merge target SHA | **FAIL** — `9c241828` run 1490 |
| Fresh full PostgreSQL backup + checksum | **FAIL** |
| Owner explicit deploy approval | **FAIL** — pending |
| Deploy scripts pin `MYSALOON_DEPLOY_SHA` | **READY** (local patch) |
| Local user-web artifact build | **PASS** — `buildId=35a0b10` |

**Post-deployment smoke (within 15 min of coordinated FE+BE @ same SHA):**

| Check | Action |
| --- | --- |
| Incognito unsigned private `/media/` | Expect **404**, `Cache-Control: private, no-store` |
| Owner generation list | URLs contain `pmac=`, `pexp=` |
| VPS Redis synthetic grant script | Re-run acceptance pattern; **db ≠ prod customer keys** |
| Mobile device | History / try-on / face album images load with signed query |
| `deployed-sha` + both git trees | Match approved release SHA |
| API health | `GET /health/` **200**, Redis ready |

---

## 12. Real Redis acceptance (2026-11-30, isolated)

**Branch / SHA:** `release/private-media-security-rc` @ **`3a0f19df`** (compatibility gate re-run, same day).

**Isolation verdict:** **CONFIRMED** — reuse **`127.0.0.1:6380`** (no `6381` instance). Redis **PID 2456** (`redis-server.exe --port 6380 --bind 127.0.0.1`); `DB 0` empty; `DB 15` only synthetic `priv_media_grant:v1:…` keys. No repo config points production at `6380` (VPS staging docs: `6379/15`). Harness uses **pattern delete** on synthetic keys only — **no `FLUSHALL` / `FLUSHDB`**.

**Environment:** Redis **3.0.504** on Windows, logical DB **15** only (production Redis untouched). Django `REDIS_URL=redis://127.0.0.1:6380/15`, `REDIS_RESP2=1` (redis-py 8 RESP3 `HELLO` incompatible with Redis 3.x), `MYSALOON_FORCE_SQLITE_TESTS=1`, synthetic paths only.

**Artifacts:** `backend/media_store/test-artifacts/private-media-redis-acceptance/` — `redis-verification.txt`, `redis-acceptance-stdout.txt`, `redis-acceptance-summary.json`, `django-media-store-tests-stdout.txt`, `junit-media-store.xml`.

**Command:**

```bash
cd backend
set REDIS_URL=redis://127.0.0.1:6380/15
set REDIS_RESP2=1
set MYSALOON_FORCE_SQLITE_TESTS=1
set MYSALOON_PYTEST=1
set DJANGO_SECRET_KEY=redis-acceptance-private-media-key
python scripts/run_private_media_redis_acceptance.py
```

| Case | Result |
| --- | --- |
| Grant creation | **PASS** |
| Cross-process grant visibility (independent Python workers) | **PASS** |
| TTL expiration (Redis key TTL) | **PASS** |
| Revocation (`cache.delete`) | **PASS** |
| Cross-user denial without grant | **PASS** |
| Cross-user allow with ephemeral grant | **PASS** |
| Signed URL refresh (`pexp` monotonic) | **PASS** |
| Cache namespace (`mysaloon:` prefix, logical key `priv_media_grant:v1:…`) | **PASS** |
| Redis DB isolation (db15 vs db14) | **PASS** |
| Redis failure: verify fail-closed, record fail-open | **PASS** |

**Suite with real Redis backend:** `python manage.py test media_store.tests` → **38/38 OK**.

---

## 13. Final compatibility gate (2026-11-30, `3a0f19df`)

**Operator verdict:** **Pre-prod gates PASS** · **Production deploy BLOCKED** (unchanged — owner + CI + backup + device soak).

### 13.1 Production Redis version (read-only repo / docs)

| Surface | Evidence | Version |
| --- | --- | --- |
| **VPS production** | Read-only SSH `89.45.45.32` (2026-11-30): `redis-cli -p 6379 INFO server` → `redis_version:7.0.15`; `redis-cli -n 15 PING` → **PONG** (no writes) | **`7.0.15`** |
| **Railway API** | `backend/railway.toml` — managed Redis plugin → `REDIS_URL`; no image pin | **Not in repo** (managed service; typically **7.x**) |
| **Local compatibility acceptance** | Isolated `127.0.0.1:6380/15` | **`3.0.504`** — **not** production; **not** Redis 7 acceptance |

**Parity note:** **13/13 acceptance on Redis 3.0.504** is **compatibility / worst-case** only. **Redis 7.0.15 isolated acceptance** on workstation: **PENDING** (no Docker / local Redis 7). **Post-deploy** synthetic re-run on VPS `6379/15` still required (§11.2 #5).

### 13.2 Re-run acceptance (this gate)

**Commands (workstation, isolated Redis only):**

```powershell
cd backend
$env:REDIS_URL="redis://127.0.0.1:6380/15"
$env:REDIS_RESP2="1"
$env:MYSALOON_FORCE_SQLITE_TESTS="1"
$env:DJANGO_SECRET_KEY="redis-acceptance-private-media-key"
python scripts/run_private_media_redis_acceptance.py
python manage.py test media_store.tests -v 1
```

| Result | Count |
| --- | --- |
| `run_private_media_redis_acceptance.py` | **13/13 PASS** |
| `python manage.py test media_store.tests` | **38/38 OK** (~49s) |
| `StagingMobileSignedUrlContractTests` + `test_cross_user_signed_query_denied_without_grant` | **2/2 OK** |

**Artifacts:** `backend/media_store/test-artifacts/private-media-redis-acceptance/redis-acceptance-summary.json` (`commit=3a0f19df`).

### 13.3 `REDIS_RESP2` — production behavior

| Location | Behavior |
| --- | --- |
| `backend/config/redis_url.py` → `redis_client_kwargs()` | Sets `protocol=2` **only when** `REDIS_RESP2=1` (opt-in env; **unset in** `backend/.env.example`) |
| `backend/config/settings.py` → `CACHES["default"].OPTIONS` | Uses `redis_client_kwargs()` → production **default RESP3** on Redis ≥ 6 |
| `backend/scripts/run_private_media_redis_acceptance.py` | Forces `REDIS_RESP2=1` + subprocess `protocol=2` (acceptance only) |
| `redis_blocking_client_kwargs()` / `redis_channel_layer_kwargs()` | **Do not** read `REDIS_RESP2` — acceptable on prod **Redis 7**; if legacy Redis &lt; 6.0 on VPS, set `REDIS_RESP2=1` **and** audit try-on / Channels clients separately (out of RC scope) |

**Conclusion:** Local workaround does **not** alter production unless ops sets `REDIS_RESP2=1` on VPS/Railway.

### 13.4 Grant-record failure → unauthorized access

| Path | Code | Test / evidence |
| --- | --- | --- |
| Verify (cross-user HMAC, no DB row) | `_has_private_media_grant` → `False` on `cache.get` exception → `verify_private_media_query` → **deny** | Acceptance `redis_failure_fail_closed_verify` **PASS** |
| Record (ephemeral) | `record_private_media_grant` swallows `cache.set` errors (fail-open **record only**) | `redis_failure_fail_open_record` **PASS** — does **not** bypass HMAC+grant check on verify |
| HTTP gate | `serve_media` → **404** when `authorize_private_media_request` false | `test_cross_user_signed_query_denied_without_grant` **OK** |

**Security property:** Grant **write** failure cannot create a grant; verify **read** failure → **deny** ephemeral cross-user paths.

### 13.5 Redis reconnect / recovery

| Mechanism | Detail |
| --- | --- |
| `redis_client_kwargs()` | `retry_on_timeout=True`, `health_check_interval=30`, connect/socket timeouts **3s** |
| Grant layer | No bespoke reconnect — relies on Django `RedisCache` / redis-py pool; outage → verify **fail-closed** (§13.4) |
| Ephemeral UX | Owner JWT/DB paths still authorized without Redis grant |
| **Isolated probe (2026-11-30)** | After `record_private_media_grant`, `connection_pool.disconnect()` on redis-py → `_has_private_media_grant` still **true** — **`reconnect_pass: true`** · artifact: `redis-reconnect-probe.json` @ Redis **3.0.504** / `6380/15` |

Full chaos / live VPS reconnect not automated; mocked failure paths in 13-case acceptance.

### 13.6 Mobile signed URL QA (`apps/mobile` only)

| Check | Result |
| --- | --- |
| `resolveMediaUrl` keeps `?pmac=&puid=&pexp=` on API `/media/` URLs (`apps/mobile/src/api/media.ts`) | **Code +** Django mirror `test_match_api_media_keeps_query` **PASS** |
| `withWidthParam` | Pexels/covers only — **does not** strip private query params |
| Device soak (history, try-on poll, face album) | **BLOCKED** — no Android SDK/emulator on gate workstation |

### 13.7 Main CI recovery

| Item | Status |
| --- | --- |
| `origin/main` @ `9c241828` | Last known **failed** CI ([Actions run 1490](https://github.com/abushshigi/My_barber/actions/runs/46249019380)) per §11 |
| `gh` on gate workstation | **Not installed** — status **not re-polled** this gate; treat as **still blocked** until green merge SHA |
| RC on `main` | **Not merged** — deploy remains `MYSALOON_DEPLOY_SHA=3a0f19df` from branch |

### 13.8 RC vs deployed configs (repo-visible)

| Config | RC (`3a0f19df`) | Live prod (§10.3) |
| --- | --- | --- |
| `media_store/private_signing.py` | Present | **Absent** on backend `3caad448` |
| `deploy/vps/deploy-*.sh` | `MYSALOON_DEPLOY_SHA` pin | Live not on RC SHA |
| Nginx `/media/` | `deploy/vps/nginx/mysaloon-user.conf` — no `proxy_cache` | Matches live audit |

### 13.9 Fresh backup + coordinated deploy (document only)

**Before owner-approved deploy:**

1. `sudo bash deploy/vps/pre-release-backup.sh` → record `BACKUP_DIR` (script now emits `postgres-full.dump`, `checksums.sha256`, `postgres-full.restore-list.txt` — run on VPS **same day** as deploy).
2. Verify backup: `sha256sum -c checksums.sha256`, confirm non-empty `postgres-full.restore-list.txt`.
3. `MYSALOON_DEPLOY_SHA=3a0f19df bash deploy/vps/deploy-frontends.sh user` → within **≤15 min** → `deploy-backend.sh` same SHA.
4. Smoke §11.5 + VPS Redis synthetic acceptance on **`6379/15`** only.
5. Rollback: restore `BACKUP_DIR/user-dist.tar.gz` + prior backend git SHA; do not leave mixed FE/BE &gt;15 min.

---

## 14. Security release verification agent (`9355fe18`, 2026-11-30)

**Continue-from:** `9355fe18` · **Code unchanged** since `3a0f19df` → **did not re-run** 38 Django / 13 Redis acceptance cases.

### 14.1 Unresolved gate closure matrix

| # | Gate | Status | Evidence |
| --- | --- | --- | --- |
| 1 | **Production Redis version** (read-only VPS) | **PASS** | SSH: `redis_version:7.0.15`, Linux 6.8.0-149, `PONG` on db **15** |
| 2 | **Isolated acceptance matching prod Redis (7.x)** | **PENDING** | Workstation: **no Docker**, no local Redis **7.x**. **Done:** 13/13 @ **3.0.504** (compatibility — **not** labeled Redis 7 acceptance) |
| 3 | **Reconnect / recovery on isolated Redis** | **PASS** | `redis-reconnect-probe.json` — grant visible after `connection_pool.disconnect()` @ `6380/15` |
| 4 | **Physical mobile / emulator signed URL QA** | **PENDING** | No `adb`, no `ANDROID_SDK_ROOT`, no emulator on gate workstation; contract tests **PASS** only |
| 5 | **Production upgrade diff vs `origin/main` @ pin** | **PASS** | `git diff --stat origin/main...9355fe18` → **27 paths**, +2062/−44 (security + deploy pins + artifacts); code delta ends at `3a0f19df` |
| 6 | **Pinned deployment SHA** | **PASS** | **`MYSALOON_DEPLOY_SHA=3a0f19df`** · branch tip **`9355fe18`** (docs) · prod **`7c22e117` / `3caad448`** unchanged |
| 7 | **Pre-release backup: PG dump + checksum + archive verify** | **PENDING (runtime)** | **Script PASS** @ follow-up commit on branch — `deploy/vps/pre-release-backup.sh` adds `pg_dump -Fc`, `pg_restore -l`, `checksums.sha256`. **Not executed** on VPS post-`4110cdc2`. Last bundles: `release-20261128-192013` (has dump); **`release-20261129-143119`** (no dump) |

### 14.2 Owner / merge blockers (unchanged)

| Blocker | Status |
| --- | --- |
| Explicit production deploy approval | **Required** — not granted |
| `origin/main` CI green | **BLOCKED** @ `9c241828` ([run 46249019380](https://github.com/abushshsgi/My_barber/actions/runs/46249019380)) |
| Fresh full PostgreSQL backup (day-of-deploy) | **PENDING** — script ready; need VPS run same day as deploy |
| Mobile device soak | **PENDING** — infrastructure |
| VPS post-deploy Redis synthetic acceptance | **Post-deploy** only (no prod mutations pre-deploy) |

### 14.3 `pre-release-backup.sh` (script updated 2026-11-30)

| Artifact in `BACKUP_DIR` |
| --- |
| `deployed-sha`, FE/BE git SHAs, `user-dist.tar.gz`, `version.json`, `content_seo_*` |
| `postgres-full.dump` (`pg_dump -Fc` on `mysaloon_db` or `MYSALOON_PG_DB`) |
| `postgres-full.restore-list.txt` (`pg_restore -l`) |
| `checksums.sha256` (`postgres-full.dump`, `user-dist.tar.gz`, `content_seo_dumpdata.json`) |

**Verdict:** **BLOCKED — NOT READY FOR DEPLOYMENT APPROVAL** (owner + Main CI + Redis 7 acceptance + mobile soak + **day-of** backup execution remain open)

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

**Staging (2026-11-29):** Dedicated HTTP matrix in `test_staging_private_media_smoke.py` covers every `_PRIVATE_PREFIXES` entry plus `wallet/card_receipts/` hard-404 — see §10.1.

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
# Ran 24 tests — 1 failure: test_style_analyze_returns_suggestions (salon_name None != 'Test Salon')
```

**Pre-existing proof (2026-11-29):** Same failure on `origin/main` @ latest (`git checkout origin/main` + single test). Root cause: `ai/salon_match.py` returns `salon_name: null` when mock analyze does not satisfy matcher — **not introduced by RC** (`ai/` signing-only delta).

---

## 4. Deployment readiness

### Repository / build artifacts (verified locally)

| Artifact | Command | Result |
| --- | --- | --- |
| Security suite | `python manage.py test media_store.tests` | **38/38 OK** (22 baseline + 16 staging smoke) |
| User production build | `npm run build -w user-web` | **OK** — `buildId=9f32f94` (local RC tree) |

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
| `media_store.tests` | **PASS** — 38/38 (2026-11-30 local) |
| `ai.tests` full module | **PARTIAL** — 23/24 (1 legacy failure unrelated to media) |
| `user-web` production build | **PASS** |
| Staging acceptance (synthetic, local) | **PASS** — §10 |
| Production synthetic media GET smoke | **404** unsigned path (pre-RC deploy) — §10.4 |
| Live VPS SHA + nginx audit | **PASS** (read-only SSH) — §10.3 |
| Mobile device soak | **NOT RUN** — contract test in staging suite |
| Playwright Morf E2E | **NOT RUN** on this branch |

### Unresolved risks before production

1. **Mixed-version window** — must be ≤15 min with monitoring.
2. **`SECRET_KEY` rotation** during deploy invalidates all in-flight signed URLs.
3. **Redis availability** — ephemeral studio previews fail closed without grant; core owner-held media still works via JWT/DB.
4. **Old unsigned URLs** in user bookmarks / CDN — user-visible broken images until refresh.
5. **Mobile** — query preservation verified in source only; no on-device validation.
6. ~~**Prefix coverage**~~ — **closed in staging smoke** (§10.1).
7. **Production still serves pre-RC cache headers** on private 404 (`Cache-Control: private, max-age=3600`) until coordinated deploy.
8. **Signed URL capability** — anyone holding a valid `pmac` query may read until `pexp` (by design for `<img>`).

---

## 10. Staging acceptance & production read-only audit (2026-11-29)

Synthetic users and `SimpleUploadedFile` bytes only. No customer media paths inspected.

### 10.1 Isolated staging — HTTP status matrix

Command: `MYSALOON_FORCE_SQLITE_TESTS=1 python manage.py test media_store.tests.test_staging_private_media_smoke -v 2`

| Prefix / case | Anonymous `GET /media/...` | Owner Bearer | Owner signed `pmac` | Other user Bearer | Other user HMAC w/o grant | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `wallet/card_receipts/` | **404** | **404** | **404** | **404** | — | Hard block in `serve_media` |
| `ai-style/generations/` | **404** | **200** | **200** | **404** | **404** | DB ownership |
| `ai-style/tryon-results/` | **404** | — | **200** | **404** | **404** | Ephemeral Redis grant |
| `ai-style/uploads/` | **404** | — | **200** | **404** | — | Grant-only prefix |
| `ai-style/tryon-jobs/` | **404** | **200** | **200** | **404** | — | `TryOnTask` row |
| `ai-style/history/` (face) | **404** | **200** | **200** | **404** | — | `AiStyleHistoryEntry` |
| `care/scans/` | **404** | **200** | **200** | **404** | — | `IngredientScanEntry` |
| `hair-advisor/scans/` | **404** | **200** | **200** | **404** | — | `HairScan` |
| `hair-advisor/submissions/` | **404** | **200** | **200** | **404** | — | `ProductSubmission` |
| Expired `pexp` (generation) | **404** | — | **404** | — | — | Fresh list re-signs `pexp` |
| Revoked share / anon private | — | — | — | — | — | Covered in baseline 16 tests |

**Grant & multi-worker**

| Case | Result |
| --- | --- |
| Redis grant deleted after cross-user HMAC | **Deny** (`authorize_private_media_request` → False) |
| `DatabaseCache` shared store (simulates 2 workers / Redis) | **Grant visible** across “workers” |
| Try-on poll mock (`get_tryon_job`) | **200** + `preview_image` contains `pmac=` |
| Style history create | **201** + `photo_url` contains `pmac=` |
| Mobile `matchApiMedia` regex | **Query preserved** (`pmac`, `pexp` in captured path) |

### 10.2 Automated suites (reproducible)

```bash
cd backend
export MYSALOON_FORCE_SQLITE_TESTS=1
python manage.py test media_store.tests -v 2
# Ran 38 tests — OK (2026-11-29 staging acceptance)

python manage.py test ai.tests -v 1
# Ran 24 tests — FAILED (failures=1) — same as origin/main
```

### 10.3 Authorized read-only VPS audit (host `89.45.45.32`, key `~/.ssh/mysaloon_vps`)

| Check | Live value | RC repo expectation |
| --- | --- | --- |
| `deployed-sha` | `7c22e117` | Not RC (`d8f5bca3`) — **security RC not on VPS** |
| Frontend git (`/opt/mysaloon/Mybarber`) | `7c22e117` | Matches deployed user dist |
| Backend git (`/var/www/mysaloon/source`) | `3caad448` | Not RC |
| `version.json` on VPS | `buildId=7c22e11` | Local RC build `9f32f94` |
| Nginx `/media/` | `proxy_pass http://127.0.0.1:3000`; **no** `proxy_cache` | Matches `deploy/vps/nginx/mysaloon-user.conf` |
| Deprecated `mysaloon-user-cache.snippet` | **0** `proxy_cache` refs | Must stay disabled |
| `DJANGO_DEBUG` (`.env`) | **`false`** | Production-safe |
| Latest backup | `/var/lib/mysaloon/backups/release-20261129-143119` | Contains `deployed-sha`, both git SHAs, `user-dist.tar.gz`, `content_seo` dump |

**Nitro / CDN (pre-RC production):** Unsigned synthetic private `GET https://mysaloon.uz/media/ai-style/generations/synthetic-staging-rc-nonexistent.jpg` → **HTTP 404** with `Cache-Control: private, max-age=3600` (post-RC user deploy should emit `private, no-store` per `api-proxy.server.ts`).

### 10.4 Backup verification & deploy / rollback (coordinated)

**Before production (required):**

```bash
sudo bash deploy/vps/pre-release-backup.sh
# Record BACKUP_DIR from output (e.g. /var/lib/mysaloon/backups/release-YYYYMMDD-HHMMSS)
```

Latest verified backup contents (2026-11-29 14:31 UTC): `backend-git-sha.txt`, `frontend-git-sha.txt`, `deployed-sha`, `user-dist.tar.gz`, `version.json`, `content_seo_*`.

**Safest order (unchanged from §4):**

1. Tag RC security SHA (`d8f5bca3` or staging-evidence commit on branch).
2. `pre-release-backup.sh` → record `BACKUP_DIR`.
3. Deploy **user web** from RC (`deploy-frontends.sh user`).
4. Within **≤15 min**, deploy **backend** from same SHA (Railway / VPS).
5. Smoke: incognito synthetic private **404**; owner generation list shows `pmac=`; spot-check `Cache-Control: private, no-store` on private `/media/`.

**Rollback:** (1) Restore prior Railway backend revision, (2) restore `user-dist.tar.gz` from `BACKUP_DIR` if proxy headers changed, (3) verify `deployed-sha` matches restored artifacts. Do not leave mixed versions >15 min.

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
- [x] Staging smoke passed (synthetic media) — §10.1 (2026-11-29)
- [x] Live deployed SHAs documented pre/post — §11.1 #1 (`7c22e117` / `3caad448`, 2026-11-30)
- [ ] `main` CI green on merge SHA (currently **failed** @ `9c241828`)
- [ ] Fresh `postgres-full.dump` / `pg_dump -Fc` immediately pre-deploy
- [ ] **Explicit production deploy approval** (name + date)
- [ ] No deploy from `fix/private-media-authorization`

**STOP:** No merge to `main`, no VPS production deploy until §11.2 blockers cleared.

---

## Decision (2026-11-30)

**BLOCKED — NOT READY FOR DEPLOYMENT APPROVAL**

Security RC at **`3a0f19df`** (`9355fe18`→ docs) is **pre-prod complete** for compatibility (38/38, **13/13** @ **3.0.504** — not Redis **7.0.15** acceptance). Production deploy remains **blocked** until owner sign-off, **`main` CI recovery** (`9c241828`), **day-of `pre-release-backup.sh` run** on VPS (script ready §14.3), **mobile device soak** (PENDING), **Redis 7.x isolated or post-deploy VPS synthetic** acceptance, and coordinated deploy @ pinned SHA.

---

## 9. Test evidence (reproducible)

```bash
cd backend
export MYSALOON_FORCE_SQLITE_TESTS=1
python manage.py test media_store.tests -v 2
# Ran 38 tests — OK (2026-11-29 staging acceptance)
```

```bash
npm run build -w user-web
# buildId=9f32f94 in dist/client/version.json (local RC tree)
```

---

## Related documents

- [MYSALOON_PRIVATE_MEDIA_SECURITY_REPORT.md](./MYSALOON_PRIVATE_MEDIA_SECURITY_REPORT.md) — technical detail at `d7aa3c27`  
- Morf ecosystem quality report on `feat/morf-ai-ecosystem-quality` (finding source)