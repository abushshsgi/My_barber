# Content Studio — Release Readiness Report

**Date:** 2026-11-29  
**Branch:** `feat/admin-content-studio-p0`  
**Production:** **DO NOT DEPLOY** — P0 E2E must be green on final SHA.

## Current head (blocker resolution)

| Item | Value |
| --- | --- |
| Prior blocker SHA | `9003d54d` — E2E [**46272319417**](https://github.com/abushshsgi/My_barber/actions/runs/46272319417) |
| Final HEAD | **`f89c4bd0`** (docs); CI fix **`53ab6816`** |
| PG CI (throttle code) | [**46276361426**](https://github.com/abushshsgi/My_barber/actions/runs/46276361426) @ `c5a35241` — **success** |
| Latest E2E | [**46279294346**](https://github.com/abushshsgi/My_barber/actions/runs/46279294346) @ `53ab6816` — Chromium install **OK**; lifecycle **fail** (~20s) |
| Prior E2E churn | [**46278529042**](https://github.com/abushshsgi/My_barber/actions/runs/46278529042) — install fail on `ubuntu-latest` |

## GitHub Actions — run 46272319417 (`9003d54d`)

| Step | Result |
| --- | --- |
| Backend migrate + `seed_content_studio_e2e` | **success** |
| Django `:8001` | **success** |
| `npm ci` | **success** |
| Vite `:5174` + `DEV_API_TARGET` | **success** |
| Smoke `POST /api/v1/admin/auth/token/` | **success** |
| **Playwright lifecycle** | **failure** (~13s) |

**Job:** [141375754809](https://github.com/abushshsgi/My_barber/actions/runs/46272319417/job/141375754809)

### Log access

| Source | Result |
| --- | --- |
| `gh run view 46272319417 --log-failed` | **Unavailable** — `gh` not on owner Windows agent |
| `GET .../jobs/141375754809/logs` | **403** without token |
| Artifact `content-studio-e2e-log` (2.3 KB) | **403** without token |
| Check annotation | `Process completed with exit code 1` (step 10 — lifecycle only) |

### First failure (evidence-based, `9003d54d`)

Commit `9003d54d` shipped:

1. `apps/admin/playwright.config.ts` — **`channel: "chrome"`** when `CI=true` (bundled Chromium path skipped).
2. **No** `playwright install` step in `.github/workflows/content-studio-e2e.yml`.

All upstream steps green; failure duration (~13s) matches **immediate browser launch abort** on serial suite start, not a single UI timeout.

**First affected test (serial order):** `login and overview metrics` — runtime `browserType.launch` / missing Chrome channel, not an `expect(` assertion.

**Owner confirmation (optional):** download artifact `content-studio-e2e-log` from run 46272319417 and paste the first `Error:` line.

### Follow-on CI failures (install churn — not production)

| Run | SHA | First red step | Annotation / note |
| --- | --- | --- | --- |
| [**46276361750**](https://github.com/abushshsgi/My_barber/actions/runs/46276361750) | `c5a35241` | Install Playwright Chromium | `npx`/`npm exec` — **0s** (devDeps / CLI) |
| [**46277338567**](https://github.com/abushshsgi/My_barber/actions/runs/46277338567) | `0bf91aa6` | `microsoft/playwright-github-action@v1` | **Cannot install dependencies for this linux distribution!** |
| [**46278529042**](https://github.com/abushshsgi/My_barber/actions/runs/46278529042) | `bc4819d4` | Install Chromium CLI | exit **1** in ~0s on `ubuntu-latest` (`install --with-deps` / OS deps) |

**Fix on candidate head:** `runs-on: ubuntu-22.04`; `npm ci --include=dev`; `npx playwright install --with-deps chromium`; bundled `Desktop Chrome` only (no `channel: "chrome"`).

## Security — AuthIPThrottle audit

| Check | Status |
| --- | --- |
| `AuthIPThrottle` fail-open removed | **VERIFIED** — cache errors → `allow_request` **False** |
| `CacheFailOpenMixin` production | **VERIFIED** — fail-open only `MYSALOON_QA_ISOLATED` / `MYSALOON_FORCE_SQLITE_TESTS` |
| Unit tests | **VERIFIED** — `accounts/test_auth_throttle_security.py` (5/5 OK locally) |
| Isolated CI Redis | **UNCHANGED** — `REDIS_URL` cleared under QA flags in `settings.py` |

## Playwright lifecycle (spec)

| Item | Count / note |
| --- | --- |
| Scenarios in `content-studio.spec.ts` | **13** (+ editor publish 403, + schedule/cancel) |
| Workers | **1** (serial `describe`) |
| CI Node | **22** LTS |
| Local | Playwright CLI **hangs on Node 24.x** on owner Windows — use Node **22** LTS, **one** test process |
| Screenshots | `CONTENT_STUDIO_SCREENSHOT_DIR` → artifact `content-studio-playwright` (**pending green E2E**) |

Coverage: overview, list, API create, editor persistence + second browser context, translation, SEO/revisions, publish snapshot + republish + public HEAD, unpublish 404, editor publish deny, schedule/cancel offline, restore w/o publish, mock AI, calendar/analytics UI.

## P0 acceptance gate

| Gate | Status |
| --- | --- |
| PostgreSQL 16 CI | **VERIFIED** `46276361426` @ `c5a35241` (no `backend/accounts` delta on later CI-only commits) |
| Auth throttle production safety | **VERIFIED** (unit tests) |
| Real admin E2E | **AWAITING GREEN** on final SHA |
| Published snapshot protection | **IMPLEMENTED** (spec + Django `content_seo` tests) |
| Backend persistence across contexts | **IMPLEMENTED** (spec: API + `browser.newContext`) |
| Admin screenshots | **PENDING** green E2E artifact |

**Gate result:** **FAIL** — run **46279294346** proves browser install; lifecycle still red. Owner: paste artifact **`content-studio-e2e-log`** from that run (first `Error:` / `expect(`).

## Restrictions observed

No production deploy, merge to `main`, paid AI execution, production publication, or port `8000` disruption. No P1 AI / P2 Analytics expansion.

## Reports index

- [PostgreSQL CI](./MYSALOON_CONTENT_STUDIO_POSTGRESQL_CI_REPORT.md)
- [Full-Stack E2E](./MYSALOON_CONTENT_STUDIO_FULLSTACK_E2E_REPORT.md)