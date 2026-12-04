# MySaloon v3.5.0 — Admin Critical Fix Report

**Date:** 2025-12-04  
**Scope:** Admin routing (Academy, Guide management, Guide editor, SEO analytics)  
**Local HEAD (pre-commit):** `39b672e702f36a59eb8a7c437b2fbea09df796c8`

---

## Executive summary

| Item | Status |
|------|--------|
| Academy nested routing | **Fixed** — parent layouts now render `<Outlet />` |
| Guide list / editor routes | **Fixed** — split into layout + index + editor |
| Content Studio sidebar section on Academy URLs | **Fixed** — `matchPrefixes` includes `/admin/academy` |
| SEO analytics disconnected state | **Improved** — granular reasons + owner setup panel |
| Google live sync | **Blocked in prod** until VPS/Railway env vars set (expected) |
| Backend regression tests | **Pass** — `content_seo.test_google_integrations` (4/4) |
| Admin production build | **Pass** — `apps/admin` `npm run build` |
| Playwright critical routes E2E | **Added** — requires local API + `PLAYWRIGHT_*` creds |
| Production authenticated verification | **Not run** — needs deploy + admin login on `admin.mysaloon.uz` |

---

## Root causes

### 1. Academy / guides / editor (primary — routing)

**Cause:** TanStack Router nested file routes treated `admin.academy.tsx` and `admin.academy.guides.tsx` as **parent layouts**, but both rendered full page components **without `<Outlet />`**. Child routes (`/admin/academy/guides`, `/admin/academy/guides/editor`) could not mount, so navigation appeared broken (often showing only the Academy overview or an empty main area). Users interpreted this as a redirect to the dashboard because the **icon rail** defaulted to the Dashboard section when `pathname` did not match `/admin/content` (Academy lived under Content nav but not `matchPrefixes`).

**Files:**

- `apps/admin/src/routes/admin.academy.tsx` — was `AdminAcademyPage` only
- `apps/admin/src/routes/admin.academy.guides.tsx` — was guide list without `Outlet`; editor nested underneath

**Fix:**

- `admin.academy.tsx` → layout with `<Outlet />`
- `admin.academy.index.tsx` → Academy overview
- `admin.academy.guides.tsx` → layout with `<Outlet />`
- `admin.academy.guides.index.tsx` → guide management table
- `admin.academy.guides.editor.tsx` → unchanged path; added `stableId` search param

### 2. Sidebar active section (UX)

**Cause:** `findActiveSection()` in `AdminShell.tsx` had no prefix for `/admin/academy`, so Academy pages showed **Dashboard** in the sub-nav.

**Fix:** `matchPrefixes` for Content Studio includes `/admin/academy`.

### 3. SEO analytics “missing_credentials” (production configuration)

**Cause:** Backend `integration_snapshot()` correctly reports disconnected when `GOOGLE_GSC_PROPERTY_URL`, `GOOGLE_GA4_PROPERTY_ID`, and/or service account JSON/file are absent on the API host. Failed sync runs are recorded when manual sync is attempted without credentials.

**Not a routing bug.** UI did not distinguish missing JSON vs missing property vs invalid JSON.

**Fix:** `backend/content_seo/services/google_integrations.py` — finer `reason` codes (`missing_credentials`, `invalid_credentials`, `missing_property`) and `integration_setup` checklist in `analytics_overview()`. Admin UI shows labeled reasons and setup steps in `admin.content.seo-analytics.tsx`.

### 4. Infrastructure

**Nginx (`deploy/vps/nginx/mysaloon-admin.conf`):** SPA fallback `try_files $uri $uri/ /index.html` is correct for deep links. No change required.

**Risk:** Production may still serve an **older `dist/client` build** without Academy route chunks until admin app is rebuilt and deployed to `/opt/mysaloon/Mybarber/apps/admin/dist/client`.

---

## Frontend changes

| File | Change |
|------|--------|
| `apps/admin/src/routes/admin.academy.tsx` | Layout + `Outlet` |
| `apps/admin/src/routes/admin.academy.index.tsx` | **New** — overview |
| `apps/admin/src/routes/admin.academy.guides.tsx` | Layout + `Outlet` |
| `apps/admin/src/routes/admin.academy.guides.index.tsx` | **New** — guide list + edit links |
| `apps/admin/src/routes/admin.academy.guides.editor.tsx` | `stableId` search; hydrate from list |
| `apps/admin/src/components/admin/AdminShell.tsx` | Academy prefix for active section |
| `apps/admin/src/routes/admin.content.seo-analytics.tsx` | Setup panel + reason labels |
| `apps/admin/src/lib/admin-api.ts` | `integration_setup` type |
| `apps/admin/e2e/admin-critical-routes.spec.ts` | **New** — direct URL + refresh tests |
| `apps/admin/src/routeTree.gen.ts` | Regenerated on build |

---

## Backend changes

| File | Change |
|------|--------|
| `backend/content_seo/services/google_integrations.py` | Credential diagnosis, `google_integration_setup()`, overview field |
| `backend/content_seo/test_google_integrations.py` | Tests for reasons + `integration_setup` |

No new migrations.

---

## Additional navigation audit

- Content Studio **sidebar** links for Academy paths now align with registered routes in `routeTree.gen.ts`.
- Full Content Studio **tab bar** (`admin.content.tsx`) already includes SEO; no duplicate Academy tabs there (by design).
- No other broken sidebar targets found for the four reported URLs; deploy stale-build risk remains the main production failure mode for *all* new routes.

---

## Test results

```
cd backend && python manage.py test content_seo.test_google_integrations -v2
→ 4 tests OK

cd apps/admin && npm run build
→ success (route tree includes /admin/academy/, /admin/academy/guides/, /admin/academy/guides/editor)
```

**Playwright:** `apps/admin/e2e/admin-critical-routes.spec.ts` — run with Django on `127.0.0.1:8000`, admin preview, and seeded `content-e2e@mysaloon.test` (same contract as `content-studio.spec.ts`).

---

## Production verification

**Status:** Pending authorized deploy.

**After deploy:**

1. Build `apps/admin` and sync `dist/client` to VPS path in nginx config.
2. Log in on `https://admin.mysaloon.uz` with a **content-capable** admin (`content.view` for SEO; `content.edit` or `content.super` for guides).
3. Verify direct load + F5 on:
   - `/admin/content/seo-analytics`
   - `/admin/academy`
   - `/admin/academy/guides`
   - `/admin/academy/guides/editor`
4. Confirm SEO page shows setup panel (if env empty) or connected state (if env set).
5. Capture screenshots (not HTTP 200 alone).

**Rollback:** Redeploy previous `dist/client` artifact; backend change is backward-compatible (extra JSON fields only). Revert git commit if needed.

---

## Owner actions (Google SEO)

Set on **API production** (Railway/VPS), not in the admin SPA:

| Variable | Purpose |
|----------|---------|
| `GOOGLE_GSC_PROPERTY_URL` | Search Console property (`sc-domain:…` or `https://…`) |
| `GOOGLE_GA4_PROPERTY_ID` | Numeric GA4 property ID |
| `GOOGLE_GSC_SERVICE_ACCOUNT_JSON` or `GOOGLE_GSC_SERVICE_ACCOUNT_FILE` | Service account key |
| `GOOGLE_GA4_SERVICE_ACCOUNT_JSON` or `GOOGLE_GA4_SERVICE_ACCOUNT_FILE` | GA4 key (or shared key if same account) |

Grant the service account email access in GSC and GA4, enable Search Console + Analytics Data APIs, then use **GSC sync / GA4 sync** on the SEO page.

---

## Remaining blockers

1. **Production deploy** of admin static build — not performed in this session.
2. **Google credentials** on API host — required for live sync (UI works without them).
3. **Authenticated prod browser test** — blocked until (1) and valid admin creds.

---

## Commit SHAs

Changes documented here were implemented locally on top of `39b672e702f36a59eb8a7c437b2fbea09df796c8`. Create a single commit grouping admin + `content_seo` changes when ready for release.