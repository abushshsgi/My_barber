# Content Studio — Release Readiness Report

**Date:** 2026-11-30  
**Branch:** `feat/admin-content-studio-p0`  
**Worktree:** `C:\Users\PC\Desktop\My_barber_feat_admin_content_studio`  
**Code SHA (fixes):** `93df8108` (`fix(content-studio): stabilize save badge and publish confirm for E2E`)  
**Docs + CI tooling SHA (this run):** pending after push (CI step split + Playwright artifact hooks)  
**Production:** **DO NOT DEPLOY** — await GitHub E2E on post-push SHA.

## E2E continuation run (2026-11-30)

| Check | Result |
| --- | --- |
| Isolated DB | `backend/content_studio_playwright_ci.sqlite3` (~3.9 MB, 2026-11-30 11:25) |
| `content_seo` migrations | **9/9 applied** — no re-migrate needed locally |
| `seed_content_studio_e2e` | **Previously exit 0 ~22s** — admins present: `content-e2e@mysaloon.test`, `content-e2e-editor@mysaloon.test` |
| Django `GET /health/` @ `:8001` | **200** (`redis` locmem — QA isolated) |
| Admin token `POST /api/v1/admin/auth/token/` @ `:8001` | **200** |
| Vite admin @ `:5174` + `DEV_API_TARGET=http://127.0.0.1:8001` | **200** — proxy `POST /api/v1/admin/auth/token/` returns JWT |
| Playwright lifecycle (13 scenarios) | **PASS** — **13/13**, ~29.0s wall, Node **22.23.5** portable |
| First failure this run | **None** |
| `content_seo` unit tests (SQLite QA DB) | **27/27 OK** (~6.2s) — not a substitute for PostgreSQL CI |

### Playwright artifacts (local run)

| Artifact | Path |
| --- | --- |
| stdout/stderr log | `content-studio-e2e.log` (repo root, worktree) |
| JUnit | `apps/admin/test-results/junit.xml` |
| HTML report | `apps/admin/playwright-report/` (when generated) |
| Screenshots (happy path) | `docs/mysaloon-v3-qa/screenshots/content-studio/01-overview.png` … `09-analytics-disconnected.png` |
| Traces | **N/A** — green run; CI config now `trace: on-first-retry` for failures |

### Prior CI vs this run

| Item | Value |
| --- | --- |
| Last failing GitHub E2E | `57d453ae` — run [**46280980362**](https://github.com/abushshsgi/My_barber/actions/runs/46280980362) |
| First failure there | `editor autosave` — `Saqlandi` badge cleared before assertion |
| Fix SHA | `93df8108` — save-state + publish `AlertDialogAction asChild` + E2E dialog scoping |
| Stale local failure snapshot | `apps/admin/test-results/content-studio-Content-Stu-12321-…/error-context.md` — login page timeout (no servers); **superseded** |

## CI changes (this continuation)

| Change | File |
| --- | --- |
| Split DB prep: **pip → migrate → seed** with **5 min** step timeouts each | `.github/workflows/content-studio-e2e.yml` |
| Failure artifacts: trace on first retry, screenshot on failure | `apps/admin/playwright.config.ts` |

Prior combined step exceeded **120s agent tool timeout** during owner-side automation; GitHub job already had `timeout-minutes: 25`. Isolated DB is **not** committed — CI always migrates + seeds fresh on Ubuntu.

## PostgreSQL migration CI

| Item | Status |
| --- | --- |
| Last known green GitHub run | [**46276361426**](https://github.com/abushshsgi/My_barber/actions/runs/46276361426) @ `c5a35241` |
| Migrations on final code SHA | **Unchanged** since `93df8108` (docs/CI-only delta on branch tip) |
| Re-run on push | `content-studio-postgres.yml` triggers on `backend/content_seo/**` — **not** triggered by workflow-only push; **re-run manually** or touch `backend/content_seo` if gate required on exact HEAD |
| Local owner Windows | **No `gh`**, **no Docker** — PG script not executed here |
| GitHub API (unauthenticated) | **Rate limited** during this run |

## Security — AuthIPThrottle audit

| Check | Status |
| --- | --- |
| `AuthIPThrottle` fail-open removed | **VERIFIED** |
| `CacheFailOpenMixin` production | **VERIFIED** |
| Unit tests | **VERIFIED** — `accounts/test_auth_throttle_security.py` |
| Isolated CI Redis | **UNCHANGED** — cleared under QA flags |

## Playwright lifecycle (spec)

| Item | Count / note |
| --- | --- |
| Scenarios in `content-studio.spec.ts` | **13** |
| Workers | **1** (serial) |
| CI Node | **22** LTS |
| Coverage | overview, list, API create, editor persistence + second browser context, translation, SEO/revisions, publish snapshot + republish + public HEAD, unpublish 404, editor publish deny, schedule/cancel offline, restore w/o publish, mock AI, calendar/analytics UI |

## P0 acceptance gate

| Gate | Status |
| --- | --- |
| PostgreSQL 16 CI | **VERIFIED** historically @ `c5a35241`; **re-run pending** if required on exact post-push SHA (see above) |
| Auth throttle production safety | **VERIFIED** |
| Real admin E2E | **GREEN local** @ `93df8108` + managed `:8001`/`:5174`; **GitHub pending** after push |
| Published snapshot protection | **VERIFIED** (spec + `content_seo` tests) |
| Backend persistence across contexts | **VERIFIED** (spec) |
| Admin screenshots | **CAPTURED** locally (9 PNGs); CI artifact on green GitHub run |

**Gate result:** **E2E PASS (local managed stack)** — **PENDING GitHub** on branch after CI commit push.

**Invalid local runs:** `PLAYWRIGHT_SKIP_WEB_SERVER=1` without Django `:8001` and Vite `:5174` (login hang / false failures).

## Restrictions observed

No production deploy, merge to `main`, paid AI execution, production publication, or port `8000` disruption. No P1 AI / P2 Analytics expansion.

## Reports index

- [PostgreSQL CI](./MYSALOON_CONTENT_STUDIO_POSTGRESQL_CI_REPORT.md)
- [Full-Stack E2E](./MYSALOON_CONTENT_STUDIO_FULLSTACK_E2E_REPORT.md)