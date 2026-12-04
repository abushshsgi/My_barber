# MySaloon v3.5.0 — Release Completion Report

**Date:** 2025-12-04  
**Reporter:** Implementation agent (continued session)

---

## Stage 0 — Repository reconciliation

| Check | Result |
|-------|--------|
| Branch | `main` @ `02662c59` (after this session’s explore commit); was `b2923426` at session start |
| `origin/main` | Synced after push of `02662c59` |
| Hotfix `b2923426` scope | **Isolated** — 13 files only (admin routes, `google_integrations`, tests, report). **No** unrelated v3.5.0 WIP included |
| Uncommitted v3.5.0 WIP | **Preserved** — analytics, growth engine, ops_monitoring (untracked), user booking/map, etc. remain local unstaged |
| `deploy/vps/prod-auth-smoke.sh` | Working tree had **accidental empty file**; **restored** from `HEAD` (no content change vs main) |

**Conclusion:** Reports are consistent — v3.5.0 body of work is still mostly **local**; admin hotfix is **on main** separately.

---

## Stage 1 — Admin critical hotfix deployment

| Item | Status |
|------|--------|
| Commit on `main` | `b2923426` (admin + backend SEO diagnostics) |
| GitHub Actions deploy | **NOT VERIFIED** (`gh` not authenticated locally) |
| Production static bundle | **PARTIAL evidence of stale build** — prod `index.html` entry `index-B84vrLer.js` ≠ local post-hotfix build (`index-BGHFbzsS.js` class) |
| Auth-guard behavior | **VERIFIED (guest)** — direct URLs preserve `next=` (no silent dashboard redirect): |
| | `/admin/academy/guides` → `/auth?next=%2Fadmin%2Facademy%2Fguides` |
| | `/admin/content/seo-analytics` → `/auth?next=%2Fadmin%2Fcontent%2Fseo-analytics` |
| Screenshot | `docs/qa/admin-prod-auth-preserve-next-seo-analytics.png` |
| Authenticated route render | **NOT TESTED** — no deploy admin creds in agent environment |
| `admin-critical-routes.spec.ts` | **NOT TESTED** — Playwright run blocked (Django local DB connection failure; prod run hung without creds) |

### Required owner actions (P0 deploy)

```bash
# On VPS (after backup)
cd /opt/mysaloon/Mybarber && git fetch && git checkout b2923426  # or git pull origin main
sudo bash deploy/vps/deploy-frontends.sh admin
cd /var/www/mysaloon/source && git pull && sudo bash deploy/vps/deploy-backend.sh  # google_integrations
bash deploy/vps/prod-auth-smoke.sh
```

Then re-run Playwright with `PLAYWRIGHT_ADMIN_BASE_URL=https://admin.mysaloon.uz` and deploy admin email/password env vars.

**Status:** **BLOCKED** (deploy + authenticated QA pending owner/VPS).

---

## Stage 2 — Explore performance

### Root cause (evidence-based)

| Layer | Finding |
|-------|---------|
| Nitro SSR | `/explore` runs `injectSeoIntoHtml` → `buildExploreCatalogPrerender` → `fetchPublishedHairstyles()` → **blocking** `GET /api/v1/hairstyles/` on every cold HTML request |
| API cold path | Full `HairstyleSerializer` over ~62 rows + persona asset filtering when query params set; **no** `scope=seo` before this session |
| Symptom | Reported ~10.6s spikes consistent with **cold API + SSR serialization**; current probes (2025-12-04) **lower** |

### Measurements (HTTP client, 5 runs)

| URL | Run 1 (cold) | Runs 2–5 (warm) |
|-----|----------------|-----------------|
| `https://mysaloon.uz/explore` | **728 ms** | **213–252 ms** |
| `https://api.mysaloon.uz/api/v1/hairstyles/` | **1020 ms** | **251–274 ms** |
| Home `/` | 705 ms | — |
| Blog `/blog` | 223 ms | — |

Baseline JSON: `docs/performance/v350-baseline-2026-12-04.json`

### Fixes implemented (commit `02662c59`)

- `GET /api/v1/hairstyles/?scope=seo` — DB `values()` lite payload, TTL **600s**
- SSR fetch uses `scope=seo`, **5 min** module cache, in-flight dedupe, **8s** timeout
- `image_path` fallback for SEO image URLs
- Test: `HairstyleApiTests.test_hairstyles_seo_scope_is_lightweight` — **PASS**

### Targets vs current

| Target | Status |
|--------|--------|
| Explore TTFB &lt; 800 ms | **PARTIAL** — warm **~220 ms**; cold **~728 ms** today; spike case not reproduced |
| Cached API p95 &lt; 200 ms | **NOT TESTED** (needs prod deploy + APM) |
| Lighthouse mobile 90+ | **NOT TESTED** this session |
| LCP ≤ 2.5s / CLS ≤ 0.1 / INP ≤ 200 ms | **NOT TESTED** |

**Status:** **PARTIAL** — code on `main`; **user + backend deploy** required for prod benefit.

---

## Stage 3 — SEO Growth

| Area | Status |
|------|--------|
| Editorial workflow / calendar / multilingual | **PARTIAL** — existing Content Studio; local WIP (`growth_engine`, `admin.content.growth.tsx`) **uncommitted** |
| hreflang / canonical / structured data | **DONE** (prior releases; explore/blog covered) |
| Duplicate / broken link detection | **PARTIAL** — `seo_validation_service` local edits uncommitted |
| Sitemap / RSS | **DONE** (existing) |
| Readiness scoring / performance reporting | **PARTIAL** — growth engine files untracked |

**Status:** **PARTIAL**

---

## Stage 4 — Analytics (GSC / GA4)

| Item | Status |
|------|--------|
| Connection diagnostics | **DONE** in `b2923426` (`missing_credentials` / `invalid_credentials` / `missing_property`, setup panel) |
| Live sync | **BLOCKED** — no production credentials |
| Historical / incremental / scheduled sync | **PARTIAL** — manual sync exists; scheduler not verified on VPS |
| Rate limits / retries / comparisons / landing queries | **NOT DONE** (roadmap) |
| Mocked tests | **DONE** — `content_seo.test_google_integrations` (4 tests) |

**Owner:** Set `GOOGLE_GSC_PROPERTY_URL`, `GOOGLE_GA4_PROPERTY_ID`, `GOOGLE_*_SERVICE_ACCOUNT_JSON` on API host; grant service account in GSC + GA4.

---

## Stage 5 — Conversion optimization

| Item | Status |
|------|--------|
| Experiments infrastructure | **PARTIAL** — `backend/analytics/experiments.py` uncommitted |
| Admin experiment UI | **NOT DONE** |
| Funnel / drop-off / OAuth recovery | **PARTIAL** — scattered local user-app edits uncommitted |

**Status:** **PARTIAL**

---

## Stage 6 — AI platform optimization

| Item | Status |
|------|--------|
| Queue counts in monitoring | **DONE** (prior) |
| Cost/latency percentiles, circuit breakers, billing idempotency | **NOT DONE** |
| `runtime.py` local edits | **PARTIAL** — uncommitted |

**Status:** **PARTIAL**

---

## Stage 7 — Monitoring

| Item | Status |
|------|--------|
| `ops_monitoring` app + migration + collector | **PARTIAL** — exists **untracked** locally; **not on `main`** |
| Scheduled collection on VPS | **NOT TESTED** |
| Admin monitoring UI | **NOT DONE** |

**Status:** **PARTIAL** (local only)

---

## Stage 8 — Full regression QA

| Suite | Result |
|-------|--------|
| `content_seo.test_google_integrations` | **PASS** (4) |
| `ops_monitoring` (when present) | **PASS** (2) |
| `ai.tests.HairstyleApiTests` | **PASS** (8) |
| `admin-critical-routes.spec.ts` | **NOT TESTED** |
| Full Playwright / payment / try-on / device QA | **NOT TESTED** |

**Physical Android / iPhone:** **NOT TESTED** (pending).

---

## Stage 9 — Git and production release

| Commit | Purpose |
|--------|---------|
| `b2923426` | Admin Academy routing + SEO diagnostics |
| `02662c59` | Explore SEO catalog performance |

**v3.5.0 tag:** **NOT CREATED** — critical gates incomplete.

### Rollback

1. Admin: redeploy previous `apps/admin/dist/client` artifact.  
2. Backend: `git checkout 39b672e7` + `deploy-backend.sh`.  
3. User (after explore deploy): redeploy prior user bundle.  
4. DB: reverse `ops_monitoring` migration only if applied.

### Backup

No production backup taken from this environment — **owner must snapshot DB + media before VPS deploy**.

---

## Summary table (eight priorities)

| Phase | Status |
|-------|--------|
| P0 Admin hotfix | **PARTIAL** — merged; **prod deploy + auth QA BLOCKED** |
| Explore performance | **PARTIAL** — fix merged; deploy + Lighthouse **pending** |
| SEO growth | **PARTIAL** |
| GSC/GA4 analytics | **PARTIAL** (diagnostics DONE; live **BLOCKED**) |
| Conversion / experiments | **PARTIAL** |
| AI platform optimization | **PARTIAL** |
| Monitoring | **PARTIAL** (local untracked) |
| Full QA / tag | **BLOCKED** |

---

## Remaining blockers

1. VPS deploy of `b2923426` admin + backend (and `02662c59` backend before user SSR uses `scope=seo`).  
2. Authorized admin credentials for production Playwright + screenshots.  
3. Google API credentials for live analytics.  
4. Commit + review remaining v3.5.0 WIP in phased commits (do not mix with hotfix).  
5. Lighthouse / CrUX measurement post-deploy.

**v3.5.0 is not release-complete.**