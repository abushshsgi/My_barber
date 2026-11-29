# Content Studio — Release Readiness Report

**Date:** 2026-11-29  
**Branch:** `feat/admin-content-studio-p0`  
**Production:** **DO NOT DEPLOY** — P0 E2E must be green on final SHA.

## Current head (blocker resolution)

| Item | Value |
| --- | --- |
| Prior head | `9003d54d` — E2E run [**46272319417**](https://github.com/abushshsgi/My_barber/actions/runs/46272319417) (**failure**, lifecycle ~13s) |
| Blocker-resolution commit | **`c5a35241`** (+ CI follow-up if install step fails) |
| PG CI re-run | [**46276361426**](https://github.com/abushshsgi/My_barber/actions/runs/46276361426) @ `c5a35241` — **success** |
| E2E re-run attempt | [**46276361750**](https://github.com/abushshsgi/My_barber/actions/runs/46276361750) @ `c5a35241` — **failure** on `npm exec`/`npx` Playwright install (0s) |

## GitHub Actions (verified metadata)

### Run 46272319417 (`9003d54d`)

| Step | Result |
| --- | --- |
| Backend migrate + `seed_content_studio_e2e` | **success** |
| Django `:8001` | **success** |
| `npm ci` | **success** |
| Vite `:5174` + `DEV_API_TARGET` | **success** |
| Smoke `POST /api/v1/admin/auth/token/` | **success** |
| **Playwright lifecycle** | **failure** (~13s) |

**Job:** `playwright-lifecycle` — [141375754809](https://github.com/abushshsgi/My_barber/actions/runs/46272319417/job/141375754809)

**Authenticated logs / artifacts:** API returned **401/403** for job logs and artifact ZIP without owner token. Artifacts recorded: `content-studio-e2e-log` (2.3 KB), `content-studio-playwright` (193 KB). UI: **Sign in to view logs**.

### Inferred first failure (46272319417)

Without owner-supplied `content-studio-e2e.log` or `junit.xml`, the failure is consistent with:

1. **Playwright launch / browser profile** — CI config used `channel: "chrome"` with **no** `playwright install` step (commit `9003d54d`). Step duration (~13s) matches **immediate suite abort** (11 serial tests), not per-scenario UI timeouts.
2. **Ruled out** — Django seed, admin JWT smoke, Vite readiness (all green before Playwright).

**Corrective action (this session):** bundled **Chromium 1.52** via `npx playwright install --with-deps chromium`; remove GHA `channel: "chrome"` workaround; Node **22** LTS; preflight `--list`; screenshots artifact on all runs.

### PostgreSQL CI (last verified success)

| Run ID | Commit | Result |
| --- | --- | --- |
| [**46258262692**](https://github.com/abushshsgi/My_barber/actions/runs/46258262692) | `054dea0a` | **success** — PG16, **27** `content_seo` tests |

Re-run on blocker-resolution commit required after `backend/accounts/throttles.py` change.

## Security — AuthIPThrottle audit

| Check | Status |
| --- | --- |
| `AuthIPThrottle` fail-open removed | **IMPLEMENTED** — cache errors → **deny** (`allow_request` → `False`) |
| `CacheFailOpenMixin` production | **IMPLEMENTED** — fail-open only when `MYSALOON_QA_ISOLATED` or `MYSALOON_FORCE_SQLITE_TESTS` |
| Automated tests | **IMPLEMENTED** — `accounts/test_auth_throttle_security.py` (5 tests) |
| Isolated CI Redis | **UNCHANGED** — `REDIS_URL` cleared in `settings.py` for QA flags |

## Playwright lifecycle (spec)

| Item | Count / note |
| --- | --- |
| Scenarios in `content-studio.spec.ts` | **13** (was 11; +editor publish 403, +schedule/cancel) |
| Workers | **1** (serial `describe`) |
| Local | Node **v24.15** on owner Windows — Playwright CLI **hangs**; use **Node 22 LTS** + single terminal |
| Screenshots | `CONTENT_STUDIO_SCREENSHOT_DIR` → CI artifact `content-studio-playwright` |

Coverage includes: overview, list, API create, editor persistence + second browser context, translation duplicate, SEO/revisions, publish snapshot + republish + public HEAD, unpublish 404, **granular publish deny**, **scheduled offline**, restore w/o publish, mock AI, calendar/analytics UI.

## P0 acceptance gate

| Gate | Status |
| --- | --- |
| PostgreSQL 16 CI | **VERIFIED** (46258262692); **re-run pending** on final SHA |
| Auth throttle production safety | **IMPLEMENTED AND VERIFIED** (unit tests) |
| Real admin E2E | **IMPLEMENTED — awaiting green CI** on final SHA |
| Published snapshot protection | **IMPLEMENTED** (API in spec + Django tests) |
| Browser persistence | **IMPLEMENTED** (spec asserts no draft in `localStorage`) |
| Admin screenshots | **PENDING** green E2E artifact |

**Gate result:** **FAIL** until Content Studio Admin E2E succeeds on blocker-resolution commit.

## Restrictions observed

No production deploy, merge to `main`, paid AI execution, or port `8000` disruption. No P1 AI / P2 Analytics expansion.

## Owner action if CI still red

Download artifact **`content-studio-e2e-log`** from the failing run and paste the first `Error:` / `expect(` line — or run:

`gh run view <run-id> --log-failed`

## Reports index

- [PostgreSQL CI](./MYSALOON_CONTENT_STUDIO_POSTGRESQL_CI_REPORT.md)
- [Full-Stack E2E](./MYSALOON_CONTENT_STUDIO_FULLSTACK_E2E_REPORT.md)