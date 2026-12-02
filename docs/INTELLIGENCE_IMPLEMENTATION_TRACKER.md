# Intelligence Improvement Program — implementation tracker

| Task ID | Module | Priority | Status | Changed files | Test results | Acceptance criteria | Limitations | Commit SHA |
|--------|--------|----------|--------|---------------|--------------|---------------------|-------------|------------|
| P1-001 | Morf AI budget | P0 | DONE | `backend/ai/morph_ops.py`, `backend/ai/test_morph_budget.py` | 2/2 OK (SQLite) | `budget_enforce` blocks new generations when daily cap reached; admin `build_budget_status.blocked` matches | Per-user limits unchanged | — |
| P1-002 | Content AI mock/fixture | P0 | DONE | `mock_policy.py`, `provider.py`, `test_mock_policy.py`, admin UI | 7/7 OK in P1 batch | `CONTENT_AI_MOCK_ONLY` gates prod; fixture only CI/DEBUG; `is_synthetic` exposed | Owner must set env to enable live Gemini | — |
| P1-003 | Scheduled publish safety | P0 | DONE | `article_service.py`, `publish_scheduled_content.py`, `0011` migration, `test_scheduler.py` | 7/7 scheduler OK | Draft cannot schedule; publish requires `approved_at` | Existing rows need re-approve before schedule | — |
| P1-004 | Hair Advisor eval dataset | P1 | DONE | `offline_manifest_catalog_gate.json`, `dataset_loader.py`, `report.py`, tests | gates PASS (n=30 catalog-present) | ≥30 catalog-present samples; gates enforced in tests; synthetic vs real labeled in report | Still synthetic fixtures, not camera photos | — |
| P1-ALL | Phase 1 bundle | P0 | DONE | see commit `c3c83889` | 29 tests OK | Approved scope | — | `c3c83889` |
| P2-001 | AI platform models | P0 | DONE (local) | `ai/platform/models.py`, migration `0039` | 14 tests OK | Registry, prompts, budgets, audit logs | Hair Advisor gate at explain entry (partial) | — |
| P2-002 | Runtime wiring | P0 | DONE (local) | `runtime.py`, `runware_tryon`, `morph_ops`, `usage_log`, content executor | incl. concurrent budget test | Model/prompt/budget reach runtime | Global morph budget still separate from per-feature row | — |
| P2-003 | Admin AI Control Center | P1 | DONE (local) | `admin_api.py`, `apps/admin` ai-control routes | `ai.test_platform_core` 20/20; admin build OK | Prompt create + version + A/B UI | — | uncommitted |
| P2-004 | Concurrent in-flight tracking | P0 | DONE (local) | `ai/platform/runtime.py` | `test_max_concurrent_uses_tryon_tasks` PASS | TryOnTask + ContentAiJob counts | Chat uses 2m usage fallback | uncommitted |
| P3A | Async Content AI worker | P0 | DONE (local) | `content_ai/queue.py`, `worker_ops.py`, `run_content_ai_worker`, `0012` | phase3 tests 9/9 OK | Redis queue + sync fallback; idempotency, cancel, recover, budget reserve | Redis worker E2E needs REDIS_URL | `aff15630` |
| P3B–G | Writer, brand, social, creative, TM, SEO sync | P0/P1 | PARTIAL→local | `social_studio.py`, admin TM/glossary/social UI | `test_social_draft_ai_fixture` PASS | Social→ad_copy job; TM+glossary UI; side-by-side locales | GSC/GA4 article-level analytics thin; scheduler cancel UI partial | uncommitted |
| P3I | Content Studio admin UX | P1 | DONE (local) | `admin.content.*` routes, nav | `npm run build` OK | Functional nav for all Phase 3 areas | SEO analytics route still legacy API | `89009a36` |
| P4-A1 | Runware try-on QC + metadata | P0 | DONE (local) | `runware_tryon.py`, `tryon_quality.py`, `usage_log.py`, `settings.py` | style lock + platform core tests | Paid QC retries capped (`TRYON_MAX_PAID_QC_RETRIES`); audit logs record prompt version + A/B; est. vs actual cost in audit summary | Live Runware quality delta not measured without owner-approved batch | — |
| P4-A2 | Explore catalog audit (62) | P0 | DONE (local) | `explore_catalog_audit.py`, `audit_explore_catalog` command, `test_explore_catalog_audit.py` | 62/62 core audit OK | Every slug has detail, style lock, generation prompt for active `TRYON_PROMPT_VERSION` | Asset check optional; women on-disk assets may warn in prod | — |
| P4-A3 | Prompt registry seed | P1 | DONE (local) | `runtime.ensure_default_prompts`, `chat_prompts.py` | platform core | tryon/chat/hair_advisor templates idempotent; chat uses registry override | Empty default bodies until admin publishes | — |
| P4-A6 | Morf chat registry | P1 | DONE (local) | `chat_prompts.build_morf_chat_system_prompt` | existing chat tests pass | Central prompt supplement without breaking catalog guards | No new Gemini model/provider | — |
| P5-B5 | Scanner recognition metrics | P1 | DONE (local) | `recognition_metrics.py`, `admin_intelligence_views.py` | manual API | Admin ops exposes 7d latency/status aggregates from `recognition_meta` | No PII/OCR stored in summary | — |
| P5-B6 | Real-image eval framework | P1 | DONE (local) | `real_image_runner.py`, `offline_manifest_real_images.json`, tests | framework test OK | Honest blocker when approved photos absent; held-out split documented | **BLOCKER:** owner-approved real product photos not in repo | — |
| P4-P5-E | Live eval proposal CLI | P1 | DONE (local) | `propose_live_ai_evaluation` command | default 20/20/30/10 → ~$0.706 | Grand total + QC worst-case try-on | **Awaiting owner approval** — no paid calls | uncommitted |
| SPRINT-A | Editorial review UX | P1 | DONE (local) | `ContentAiWizard.tsx` | manual | accept/reject/apply wired to API | — | uncommitted |

**Migrations (not deployed):** `content_seo.0011_seoarticle_approved_at`, `content_seo.0012_phase3_content_intelligence`, `ai.0039_ai_platform_core`

**Phase 3 deploy:** `python manage.py run_content_ai_worker` with `REDIS_URL`; `CONTENT_AI_QUEUE_ENABLED=true`; live Gemini/Runware only after owner approval.

**Phase 5 live evaluation (approval required):**  
`python manage.py propose_live_ai_evaluation --tryon-samples=5 --gemini-chat-samples=5 --gemini-scanner-samples=5`

**Staging deploy order:** `ai.0039` → `content_seo.0011` → `content_seo.0012` → `manage.py ensure_default_registry` (or migrate hook) → `run_content_ai_worker` service.

**Phase 6:** DONE — admin main **118 kB** / gzip **34 kB** after `autoCodeSplitting` + `manualChunks` (`apps/admin/vite.config.ts`, v3.2.3); prior baseline admin 1942 kB in Phase 7 report.  
**Phase 7:** **125/125 pass**, 2 skipped (`morph_care` gate, hybrid fixtures). Redis E2E: `REDIS_URL=redis://127.0.0.1:6379/15` + `test_content_ai_redis_integration`.  
**Live eval:** $0 spent; Runware creds missing locally; Gemini present — use `run_live_ai_evaluation --dry-run` / `LIVE_AI_EVAL_APPROVED=1`.  
**QA script:** `backend/scripts/run_intelligence_phase7.ps1`

**Blockers:** Owner-approved real product photos (P5-B6); `RUNWARE_API_KEY` for try-on/creative live eval; GSC/GA4 creds on staging for real analytics rows.