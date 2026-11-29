# Content Studio — P1 Implementation Report (mock slice)

**Date:** 2026-11-29

## Delivered in this pass

| Item | Evidence |
| --- | --- |
| `ContentAiJob` + `ContentAiReviewIssue` | migration `0009_content_ai_jobs` |
| Mock editorial review | `content_ai_service.run_editorial_review` |
| Stale on edit | `mark_article_ai_jobs_stale` in `update_article` |
| Admin APIs | `ai_admin_views.py` + `admin_urls` |
| Admin UI panel | `admin.content.articles.$articleId.tsx` |
| Tests | `test_content_ai.py` (3 tests) |
| Setting | `CONTENT_AI_MOCK_ONLY` default **true** |

## Tests

```text
content_seo total: 20 tests (includes 3 AI mock tests) — SQLite
```

## Mock provider verification

| Case | Test |
| --- | --- |
| Job + issues persisted | `test_editorial_review_persists_job_and_issues` |
| Stale after PATCH | `test_stale_after_article_edit` |
| Issue reject | `test_issue_reject` |

## Paid AI

**Disabled.** Set `CONTENT_AI_MOCK_ONLY=false` only after explicit owner approval and budget wiring.

## P2 analytics plan (no implementation)

- GSC: service account OAuth, snapshot tables, sync state model
- GA4: Data API proxy, cache aggregates
- Conversion: join existing `blog_article_view` + product events server-side
- Document in implementation plan when P1 signed off

## Remaining P1 work

- Generate / translate / SEO assist endpoints
- Apply suggestion with revision + audit
- Morf budget integration for content operations
- Async execution if worker ADR approved
- Full Playwright AI workflow

## Deployment

Requires migrations **0006–0009** on staging only. No production deploy in this pass.