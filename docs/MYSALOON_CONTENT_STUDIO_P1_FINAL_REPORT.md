# Content Studio — P1 AI & Scheduler Report

**Date:** 2026-11-29  
**Branch:** `feat/admin-content-studio-p0`  
**P0 gate:** **NOT PASSED** — PostgreSQL CI and full E2E still await first green GitHub Actions run.

## P1 scope (this branch vs target)

### Backend AI (`ContentAiJob`, `ContentAiReviewIssue`)

| Capability | Status |
| --- | --- |
| Editorial review (mock) | **IMPLEMENTED AND VERIFIED** (3 tests) |
| Draft generation | **NOT IMPLEMENTED** |
| Translation proposals | **NOT IMPLEMENTED** |
| Metadata suggestions | **NOT IMPLEMENTED** |
| Internal linking suggestions | **NOT IMPLEMENTED** |
| Suggestion apply | **NOT IMPLEMENTED** (accept/reject issue only) |
| Operation history | **IMPLEMENTED** (`GET .../ai/jobs/`) |
| Stale suggestion rejection | **IMPLEMENTED AND VERIFIED** |
| Revision binding | **IMPLEMENTED** (`source_revision`) |

### Provider integration

| Item | Status |
| --- | --- |
| Morf AI clients / billing reuse | **NOT IMPLEMENTED** for content category |
| `CONTENT_AI_MOCK_ONLY` default true | **IMPLEMENTED** |
| Paid execution guard | **IMPLEMENTED** (`assert_mock_provider_allowed`) |
| Unavailable provider state | **NOT IMPLEMENTED** (only mock path) |

**Classification:** **PARTIALLY IMPLEMENTED** — mock editorial review only; **BLOCKED** for paid/live provider until owner enables and adapter is built.

### Admin frontend AI

| UI | Status |
| --- | --- |
| Analyze (mock) | **IMPLEMENTED** |
| Generate / translate / metadata / links | **NOT IMPLEMENTED** |
| Job status / history panel | **IMPLEMENTED** (reads API) |
| Clear provider status | Label "mock" in UI |

### Scheduler

| Item | Status |
| --- | --- |
| `publish_scheduled_content` management command | **IMPLEMENTED** (this QA pass) |
| Unit tests (due / future / idempotent) | **IMPLEMENTED AND VERIFIED** (SQLite) |
| Production cron/systemd | **NOT IMPLEMENTED** (per ADR) |
| Admin calendar honesty | **IMPLEMENTED** (metadata only) |

**Classification:** **IMPLEMENTED BUT UNVERIFIED** on PostgreSQL; **NOT IMPLEMENTED** for production execution.

### AI cost & job safety

| Control | Status |
| --- | --- |
| Budget checks | **NOT IMPLEMENTED** for content AI |
| Idempotency / duplicate prevention | **NOT IMPLEMENTED** |
| Concurrent limits / timeouts | **NOT IMPLEMENTED** |
| Mock tokens not billed as real | **IMPLEMENTED** (mock provider only) |

## Recommended P1 branch plan (after P0 gate)

1. Branch from verified commit once PG CI + E2E green.
2. Implement content AI adapter against existing Morf AI stack (`ai` app settings).
3. Add operations to `ContentAiJob.Operation` without duplicate models.
4. Keep `CONTENT_AI_MOCK_ONLY=true` until owner sign-off.

## P2 analytics readiness (contracts only)

Documented in `MYSALOON_CONTENT_STUDIO_API_CONTRACT.md` and admin analytics disconnected state — **NOT IMPLEMENTED** for GSC/GA4 live integration.

**Do not start P2 implementation until P1 verified.**