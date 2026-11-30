# Content Studio — Release Readiness Report

**Date:** 2026-11-30  
**Branch:** `feat/admin-content-studio-p0`  
**Production:** **DO NOT DEPLOY** — P0 E2E must be green on final SHA after push.

## Current head (P0 final CI recovery)

| Item | Value |
| --- | --- |
| Prior failing SHA | `57d453ae` — E2E [**46280980362**](https://github.com/abushshsgi/My_barber/actions/runs/46280980362) |
| **P0 recovery candidate** | **`93df8108`** — save-state + publish dialog + E2E scoping (`origin/feat/admin-content-studio-p0`) |
| GitHub E2E on `93df8108` | **Pending** — watch `content-studio-e2e.yml` after push (no `gh` / token on owner Windows) |
| PG CI (reference) | [**46276361426**](https://github.com/abushshsgi/My_barber/actions/runs/46276361426) @ `c5a35241` — **success** |
| `gh` on owner Windows | **Unavailable** — job metadata via GitHub API; artifacts **403** without token |

## GitHub Actions — run 46280980362 (`57d453ae`)

| Step | Result |
| --- | --- |
| Backend migrate + `seed_content_studio_e2e` | **success** |
| Django `:8001` | **success** |
| `npm ci` + Playwright Chromium install | **success** |
| Vite `:5174` + smoke token | **success** |
| **Playwright lifecycle** | **failure** (~50s) |

**Job:** [141402849140](https://github.com/abushshsgi/My_barber/actions/runs/46280980362/job/141402849140)

### Log access

| Source | Result |
| --- | --- |
| `gh run view 46280980362 --log-failed` | **Unavailable** — `gh` not on owner Windows agent |
| `GET .../jobs/141402849140/logs` | **403** without token |
| Artifacts `content-studio-e2e-log`, `content-studio-playwright` | **403** without token |
| Local reproduction (Node **22.23.5**, portable) | **First `expect(` failure identified** (see below) |

### First failure @ `57d453ae` (reproduced locally)

**Test:** `editor autosave and browser persistence` (`content-studio.spec.ts:105`)

```
expect(locator).toBeVisible() — getByText('Saqlandi')
```

**Root cause:** After a successful manual save, `handleSaved` sets `dirty=false`, which triggered `useArticleSaveState` to reset `saveState` to `idle` in the same tick—clearing the **Saqlandi** badge before Playwright could assert it (save had already persisted: `rev 2`, disabled **Saqlash**).

**Secondary failure** (after save-state fix, same suite): `publish snapshot republish and public HEAD` — public GET **404** because the **Nashr qilish** `AlertDialogAction` click did not invoke `publish.mutate()` reliably; dialog remained open in failure snapshot.

## Fixes on recovery candidate

| Area | Change |
| --- | --- |
| Autosave UX / E2E | Preserve `saved` label when `dirty` becomes false (only clear `dirty`/`saving` → `idle`) |
| Publish dialog | `AlertDialogAction asChild` + `Button` so confirm invokes `publish.mutate()` |
| E2E publish step | Scope click to `alertdialog` and wait for dialog close |

Outlet/routing (`57d453ae`) — **already fixed**; not re-applied in this recovery.

## Security — AuthIPThrottle audit

| Check | Status |
| --- | --- |
| `AuthIPThrottle` fail-open removed | **VERIFIED** |
| `CacheFailOpenMixin` production | **VERIFIED** |
| Unit tests | **VERIFIED** — `accounts/test_auth_throttle_security.py` (local SQLite OK) |
| Isolated CI Redis | **UNCHANGED** — `REDIS_URL` cleared under QA flags |

## Playwright lifecycle (spec)

| Item | Count / note |
| --- | --- |
| Scenarios in `content-studio.spec.ts` | **13** |
| Workers | **1** (serial) |
| CI Node | **22** LTS |
| Local | Node **22.23.5** portable; **13/13 passed** (~16.5s) after fixes |
| Screenshots | `CONTENT_STUDIO_SCREENSHOT_DIR` — captured on CI when green |

Coverage: overview, list, API create, editor persistence + second browser context, translation, SEO/revisions, publish snapshot + republish + public HEAD, unpublish 404, editor publish deny, schedule/cancel offline, restore w/o publish, mock AI, calendar/analytics UI.

## P0 acceptance gate

| Gate | Status |
| --- | --- |
| PostgreSQL 16 CI | **VERIFIED** historically @ `c5a35241` (`content-studio-postgres.yml`); re-run on final SHA after push |
| Auth throttle production safety | **VERIFIED** (unit tests) |
| Real admin E2E | **GREEN local** — **awaiting GitHub** on post-fix SHA |
| Published snapshot protection | **VERIFIED** (spec + `content_seo` tests) |
| Backend persistence across contexts | **VERIFIED** (spec) |
| Admin screenshots | **PENDING** GitHub artifact on green E2E |

**Gate result:** **PENDING CI** — local lifecycle **PASS** on Node 22.23.5 @ `93df8108` (managed web stack). Owner-side runs with `PLAYWRIGHT_SKIP_WEB_SERVER=1` and no `:8001`/`:5174` are **invalid** (hang/timeout, not regressions).

**Verify:** `git rev-parse feat/admin-content-studio-p0` → `93df8108df536174616e99606428c8378df42693`

## Restrictions observed

No production deploy, merge to `main`, paid AI execution, production publication, or port `8000` disruption. No P1 AI / P2 Analytics expansion.

## Reports index

- [PostgreSQL CI](./MYSALOON_CONTENT_STUDIO_POSTGRESQL_CI_REPORT.md)
- [Full-Stack E2E](./MYSALOON_CONTENT_STUDIO_FULLSTACK_E2E_REPORT.md)