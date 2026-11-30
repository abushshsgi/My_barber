# Content Studio — P0 Final QA Report

**Date:** 2026-11-29  
**Branch:** `feat/admin-content-studio-p0`  
**Base:** `main` @ `7c22e117`

## Git checkpoint

| Item | Status |
| --- | --- |
| Feature branch | `feat/admin-content-studio-p0` |
| Migrations 0006–0008 (P0) | Present in repo |
| Secrets in diff | None observed |
| Excluded from commit | `*.sqlite3`, `apps/user/test-results/` |

## Automated tests

| Suite | Environment | Result |
| --- | --- | --- |
| `python manage.py test content_seo` | SQLite + `MYSALOON_FORCE_SQLITE_TESTS=1` | **20/20 OK** |
| `apps/admin npm run build` | local | **OK** |

### PostgreSQL integration

| Item | Status |
| --- | --- |
| Isolated PG on this workstation | **Blocked** — Docker CLI not available |
| Production DB | **Not touched** |
| Production migrations | **Not executed** |

**Owner action:** Run on CI/staging with isolated `DATABASE_URL`:

```bash
python manage.py migrate content_seo
MYSALOON_ALLOW_REMOTE_TEST_DB=1 TEST_DATABASE_URL=postgresql://... python manage.py test content_seo
```

## P0 release blocker — published revision safety

**Implemented:** `published_snapshot` + `pending_public_changes` (migration **0008**).

| Check | Result |
| --- | --- |
| Edit published article does not change public title until republish | **PASS** (`test_published_edit_does_not_change_public_api_until_republish`) |
| Publish copies working fields → snapshot | **PASS** (service + tests) |
| Unpublish clears snapshot | **PASS** |

## Browser storage audit

| Store | Business data? |
| --- | --- |
| localStorage | **Auth tokens only** (existing admin pattern) — no article content |
| sessionStorage | Not used by Content Studio routes |
| IndexedDB | Not used |
| TanStack Query | In-memory only — **no persist plugin** |
| Hardcoded article arrays | **None** |

## Admin E2E

| Item | Status |
| --- | --- |
| Playwright spec | `apps/admin/e2e/content-studio.spec.ts` (overview smoke) |
| Full 26-step workflow | **Partial** — requires isolated admin seed + running admin dev + backend on non-8000 conflict port |
| Seed command | `seed_content_studio_e2e` |

## Permissions

| Capability | Enforcement |
| --- | --- |
| All content admin APIs | `IsAdmin` |
| Granular roles on `AdminAccount` | **Not in schema** — future P1; documented limitation |

## Scheduler

Metadata only — see `MYSALOON_CONTENT_STUDIO_SCHEDULER_ADR.md`. UI calendar lists scheduled rows; **no auto-execution**.

## Screenshots

Not captured in CI on this run. Capture locally: `/admin/content`, `/admin/content/articles`, editor with UZ/RU/EN locale tabs, SEO panel, analytics empty state.

## P0 acceptance gate

| Gate | Status |
| --- | --- |
| Git checkpoint | Ready to push |
| SQLite tests | **PASS** |
| PostgreSQL tests | **Pending ops environment** |
| Published draft safety | **PASS** |
| Build | **PASS** |
| Full Playwright lifecycle | **Partial** |
| GSC/GA4 | N/A (P2) |

**Proceed to P1 mock AI:** yes on branch (0009), with owner review before staging deploy.