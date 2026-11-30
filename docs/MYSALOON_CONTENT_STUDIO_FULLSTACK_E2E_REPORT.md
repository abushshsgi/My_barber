# Content Studio — Full-Stack E2E Report

**Date:** 2026-11-29  
**Branch:** `feat/admin-content-studio-p0`

## E2E assets

| Asset | Description |
| --- | --- |
| `apps/admin/e2e/content-studio.spec.ts` | Lifecycle spec (overview, list, API create, editor save, 2nd context, SEO, workflow, publish snapshot, unpublish, AI mock) |
| `apps/admin/playwright.config.ts` | Port `PLAYWRIGHT_ADMIN_PORT` (default 5173), proxy `CONTENT_API_URL` |
| `.github/workflows/content-studio-e2e.yml` | Django `:8001`, SQLite `content_studio_playwright_ci.sqlite3`, seed admin |
| `seed_content_studio_e2e` | Isolated DB guard |

## Lifecycle coverage vs target checklist (28 steps)

| Step | Coverage |
| --- | --- |
| 1–5 Login, studio, metrics, list, create | **Spec + API** |
| 6–14 Edit, autosave, refresh, clear storage, re-auth, persist, 2nd context | **Spec** (manual save + debounce) |
| 15–19 Translation, SEO, workflow, approve, publish | **Partial** — translation UI not in spec; SEO via API + publish UI |
| 20–22 Public GET, sitemap/hreflang | **Partial** — GET/HEAD via API only |
| 23–26 Snapshot after edit, republish, unpublish 404, restore revision, audit | **Partial** — republish/unpublish/snapshot via API; restore/audit **not in spec** |
| 27–28 Screenshots, cleanup | **CI artifacts on failure**; fixture slug is unique per run |

**Classification:** **IMPLEMENTED BUT UNVERIFIED** for full 28-step owner checklist; **PARTIALLY IMPLEMENTED** vs literal spec scope.

## Browser storage audit (Content Studio)

| Store | Business data |
| --- | --- |
| localStorage | Auth tokens only (`mybarber_admin_access`) |
| sessionStorage | Not used by content routes |
| IndexedDB | Not used |
| TanStack Query | In-memory; no persist plugin |
| Cookies / hardcoded datasets | None for articles |

**Classification:** **IMPLEMENTED AND VERIFIED** (code review + P0 report alignment).

## Permissions

| Check | Result |
| --- | --- |
| Admin APIs | `IsAdmin` on all content admin views |
| Granular roles (editor vs publisher) | **NOT IMPLEMENTED** in `AdminAccount` schema |
| Unauthorized API probe | Covered in Django tests (`test_overview_requires_admin`) |

**Classification:** **PARTIALLY IMPLEMENTED** — binary admin only.

## Published snapshot security (automated)

| Check | Result |
| --- | --- |
| Draft 404 public | Django `SeoArticlePublicationTests` |
| Edit published → public unchanged | `test_published_edit_does_not_change_public_api_until_republish` |
| Playwright republish path | In spec (API-assisted) |
| Sitemap/cache/hreflang exhaustive | **NOT IN THIS RUN** — manual/SEO suite elsewhere |

## Local run (2026-11-29)

| Item | Result |
| --- | --- |
| Backend `:8001` + isolated SQLite | Started |
| Playwright install | Completed |
| Full spec pass | **In progress / inconclusive** — Vite webServer slow on Windows; rely on CI workflow |

## Visual QA

Screenshots not captured locally. CI uploads `test-results/` on failure.

**Classification:** **NOT IMPLEMENTED** for formal screenshot matrix (dashboard, calendar, error states).

## CI execution

| Workflow | Status |
| --- | --- |
| `content-studio-e2e.yml` | **PENDING** first run after push |