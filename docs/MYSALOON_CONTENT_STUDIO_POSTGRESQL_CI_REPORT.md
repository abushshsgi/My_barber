# Content Studio — PostgreSQL CI Report

**Date:** 2026-11-29  
**Branch:** `feat/admin-content-studio-p0`  
**Checkpoint (pre-QA commit):** `4e9e4623`

## Infrastructure added

| Artifact | Purpose |
| --- | --- |
| `.github/workflows/content-studio-postgres.yml` | Isolated **PostgreSQL 16** service on GitHub Actions |
| `backend/scripts/content_studio_postgres_ci.sh` | Fresh + upgrade migration paths, `content_seo` test suite |
| `.github/workflows/ci.yml` (update) | `content_seo` on SQLite in main backend job |

**Local workstation:** Docker CLI / local PostgreSQL **not available** — production Neon `.env` is **not** used for tests (`MYSALOON_FORCE_SQLITE_TESTS` / `TEST_DATABASE_URL` only).

## PostgreSQL CI requirements mapping

| Requirement | Implementation |
| --- | --- |
| PG 16 compatible | `postgres:16-alpine` service |
| Ephemeral DB | `mysaloon_content_ci_*` dropped/created per run |
| Test-only creds | `content_ci` / `content_ci_secret` in workflow only |
| No production network | No `DATABASE_URL` from secrets |
| Health checks | `pg_isready` + `SELECT version()` |
| Engine verification | Django `connection.vendor == "postgresql"` guard in script |
| No SQLite fallback in PG job | Script refuses if vendor is not PostgreSQL |

## Migration verification (script)

**Deployment order (content_seo only):**

1. `0001_initial`
2. `0002_seed_seo_article_drafts`
3. `0003_article_editorial_fields`
4. `0004_phase1_article_copy`
5. `0005_phase1_locale_editorial`
6. `0006_content_studio_workflow`
7. `0007_seo_validation_runs`
8. `0008_published_snapshot`
9. `0009_content_ai_jobs`

**Paths exercised:**

- **Clean:** empty DB → full `migrate` → Phase 1 integrity
- **Upgrade:** full migrate → `migrate content_seo 0005` → snapshot Phase 1 UUIDs → `migrate` to head → UUIDs unchanged

**Phase 1 fixture checks:**

- All rows in `content_seo.phase1_articles.PHASE1` (9 rows, 3 slugs × 3 locales) present
- No Phase 1 row with `status=published`
- Phase 1 UUIDs stable across `0006`–`0009`

**Rollback:** Django reverse on `0006`–`0009` drops new tables/fields; **data in new columns (snapshots, AI jobs) would be lost** — treat as forward-only for production.

## Test execution

| Suite | Environment | Local (2026-11-29) | CI |
| --- | --- | --- | --- |
| `manage.py test content_seo` | SQLite forced | **23/23 OK** | Via script after PG migrate |
| PostgreSQL CI script | PG 16 | **Not run locally** | **PENDING** — workflow must complete on push |
| PostgreSQL version | — | — | Recorded in workflow artifact `content-studio-postgres-version` |

## Feature status

| Item | Status |
| --- | --- |
| PostgreSQL CI workflow | **IMPLEMENTED BUT UNVERIFIED** (awaiting first green Actions run) |
| Migration audit automation | **IMPLEMENTED BUT UNVERIFIED** (same) |
| SQLite regression | **IMPLEMENTED AND VERIFIED** (23 tests) |

## Owner actions

1. Push branch and confirm **Content Studio PostgreSQL QA** workflow green.
2. Paste `pg_version.txt` artifact line into release report when available.
3. Do **not** run this script against production `DATABASE_URL`.