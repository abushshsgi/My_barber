# Intelligence Phases 2–7 — consolidated final report (local)

Date: 2026-12-01 · **No push, no production deploy**

## Phase completion

| Phase | Status | Evidence |
|-------|--------|----------|
| P2 Central AI Core | DONE (local) | `ai.test_platform_core` 20/20 |
| P3 Content Studio worker | DONE (local) | Redis queue + `test_content_ai_redis_integration` |
| P3B–G Content UX | DONE (local) | SEO analytics article rollup, calendar cancel, schedule UI |
| P4 Morf / try-on | DONE (local) | `ai.test_explore_catalog_audit` 62/62; `ai.test_tryon_queue` |
| P5 Hair Advisor | DONE (framework) | `hair_advisor.tests` — **BLOCKER:** owner real product photos |
| P6 Performance | BASELINE | Admin main chunk **1942 kB** (gzip 508 kB); user entry **455 kB** (gzip 141 kB) |
| P7 QA | PASS (target batch) | **125** tests OK, **2 skipped** (see below) |

## Test results (authoritative batch)

```powershell
$env:MYSALOON_FORCE_SQLITE_TESTS='1'
$env:REDIS_URL='redis://127.0.0.1:6379/15'  # isolated index — never production Redis
python manage.py test content_seo ai.test_morph_budget hair_advisor.tests
```

| Result | Count |
|--------|------:|
| Passed | 125 |
| Failed | 0 |
| Skipped | 2 |
| Errors | 0 |

**Skipped (documented):**

1. `hair_advisor.tests.test_scan_api` — `morph_care subscription gate` when entitlements not seeded in SQLite batch.
2. `hair_advisor.tests.test_hybrid_recognition` — `fixtures missing` when hybrid image fixtures absent.

**Fixes this pass:** `test_publisher_can_publish_when_approved` sets `approved_at`; `TryOnReliableQueueTests.databases`; bookings `tests.py` removed (package discover clash); Redis errors cleared via `REDIS_URL` DB **15**.

## Live AI evaluation

| Bucket | n | Est. USD | Executed |
|--------|---|----------|----------|
| Runware try-on | 20 | 0.48 | **Skipped** — `RUNWARE_API_KEY` not in local env |
| Gemini chat | 20 | 0.016 | Planned only (`run_live_ai_evaluation --dry-run`) |
| Gemini scanner | 30 | 0.09 | Planned only |
| Creative Runware | 10 | 0.12 | **Skipped** — Runware creds |
| **Total** | | **0.706** cap | **$0.00 spent** |

Hard ceiling **$1.00** enforced in `run_live_ai_evaluation`. Paid execution requires `LIVE_AI_EVAL_APPROVED=1` and bucket adapters + approved images.

## Performance (before — same machine, 2026-12-01)

| App | Main JS (minified) | gzip |
|-----|-------------------:|-----:|
| Admin | 1,942 kB | 508 kB |
| User (index) | 455 kB | 141 kB |

No code-splitting change applied this pass (baseline only).

## Migrations (deploy order)

1. `ai.0039_ai_platform_core`
2. `content_seo.0011_seoarticle_approved_at`
3. `content_seo.0012_phase3_content_intelligence`

## Workers (staging/production-compatible)

| Process | Command | Env |
|---------|---------|-----|
| Content AI | `python manage.py run_content_ai_worker` | `REDIS_URL`, `CONTENT_AI_QUEUE_ENABLED=true` |
| Try-on queue | existing worker / `process_next_tryon_job` loop | `REDIS_URL`, `TRYON_QUEUE_ENABLED` |

Health: `GET /api/v1/admin/content/ai/jobs/health/`

## Staging deploy

1. Apply migrations (order above).  
2. Set `REDIS_URL` to staging Redis (not prod).  
3. Start `run_content_ai_worker` alongside API.  
4. Admin: validate Content Studio with `CONTENT_AI_FIXTURE_MODE` or owner-approved live keys.

## Rollback

- Revert deploy SHA; DB: reverse migrations `0012` → `0011` → `0039` only if no dependent data (backup first).  
- Disable workers: `CONTENT_AI_QUEUE_ENABLED=false` (sync fallback remains).

## Remaining blockers

- Owner-approved **real product photos** (P5-B6).  
- **RUNWARE_API_KEY** for try-on/creative live eval.  
- GSC/GA4 live sync needs production Google service account env on staging.

## Git

Local commits created this session (SHAs in `git log` after commit). **Not pushed** per owner directive.