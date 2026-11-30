# Content Studio — P1 AI Architecture (mock-first)

**Branch:** `feat/admin-content-studio-p0` (P1 included; not merged)  
**Date:** 2026-11-29

## Principles

- AI runs **only on the server** (`CONTENT_AI_MOCK_ONLY=true` default).
- No provider secrets in browser.
- Results persisted in PostgreSQL.
- Advisory only — no auto-publish.
- Stale jobs when `content_revision` changes.

## Reused infrastructure

| Component | Reuse |
| --- | --- |
| Admin JWT | Yes |
| `AuditLog` | Yes (`content_ai_*` actions) |
| Morf budget tables | **Not wired yet** — content AI uses mock cost fields only |
| Celery/RQ | **Not used** — synchronous mock execution |

## Models (migration 0009)

### `ContentAiJob`

- FK `article`, `source_revision`, `operation`, `status`, `provider`, `model_name`
- `input_payload`, `result_payload`, token/cost fields
- `is_stale`, `created_by_admin_id`, timestamps

### `ContentAiReviewIssue`

- FK `job`
- `category`, `severity`, `section`, `excerpt`, `explanation`, `suggested_correction`
- `requires_human`, `resolution_status` (open/accepted/rejected/applied)

## Services

`content_seo/services/content_ai_service.py`

- `run_editorial_review` — mock heuristics on saved revision
- `mark_article_ai_jobs_stale` — on article PATCH
- `resolve_review_issue` — accept/reject with stale guard

## API (admin)

| Method | Path |
| --- | --- |
| POST | `/api/v1/admin/content/articles/<uuid>/ai/review/` |
| GET | `/api/v1/admin/content/articles/<uuid>/ai/jobs/` |
| POST | `/api/v1/admin/content/ai/issues/<uuid>/action/` `{ "action": "accept"|"reject" }` |

## Frontend

Article editor panel **AI tahrir (mock)** — calls `postAdminContentAiReview`, lists issues from `fetchAdminContentAiJobs`.

## Not implemented (P1 remainder)

- Generate draft, translate, SEO assist operations
- Apply suggestion → PATCH article + revision
- Async job queue
- Paid provider integration
- Separate content AI budget caps (integrate Morf budget service)

## Security

- `assert_mock_provider_allowed()` blocks when `CONTENT_AI_MOCK_ONLY=false` without paid approval workflow
- Stale review cannot accept/reject
- Article content treated as untrusted input for future LLM prompt assembly