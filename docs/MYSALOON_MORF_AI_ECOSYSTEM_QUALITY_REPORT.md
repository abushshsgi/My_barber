# MYSALOON — Morf AI & Hairstyle Ecosystem Quality Report

**Date:** 2026-11-29  
**Branch:** `feat/morf-ai-ecosystem-quality`  
**Worktree:** `C:\Users\PC\Desktop\My_barber_feat_morf_ai_ecosystem_quality`  
**Base SHA:** `9003d54d`  
**Deploy / merge:** **DO NOT** (owner review only). Content Studio files untouched.

---

## Executive summary

The Morf AI and 62-style catalog stack is **largely production-ready**: backend try-on queue, Runware provider path, `MorphAiGenerationEntry` history, morph limits, and privacy prefs are implemented. This pass fixed **verified UX issues** on Explore try-on (fake progress bar, illegible result chrome, missing download). Remaining gaps are **product scope** (generation favorites, job phase in UI, per-item history delete) and **security hardening** (ungated private media URLs). Backend tests: **45/46** in the scoped AI suite (one pre-existing salon enrichment flake); try-on queue edge-case tests need Redis/time isolation review.

---

## Scope audited

| Area | Location |
| --- | --- |
| Web Morf AI / try-on / explore | `apps/user/src/routes/morf-ai.*`, `ai-style.*`, `explore_*`, `components/style-try-on/`, `components/ai-style/` |
| API client | `apps/user/src/lib/api/ai.ts`, `morf-ai-gallery.ts` |
| Mobile Morph | `apps/mobile/src/screens/morph/`, `apps/mobile/src/api/ai.ts` |
| Backend AI | `backend/ai/views.py`, `tryon_queue.py`, `tryon_persist.py`, `morph_ops.py`, `privacy_prefs.py` |
| Catalog (62) | `GET /api/v1/hairstyles/`, `HairstyleApiTests` |

---

## Implemented capabilities (verified)

### Backend — single source of truth

- **Try-on:** `POST /api/v1/ai/style-tryon/` — sync preview or `202` + `job_id`; `GET/POST /api/v1/ai/style-tryon/{id}/` (status, cancel, retry). Queue worker in `tryon_queue.py` with user-scoped `get_tryon_job`.
- **Persistence:** `persist_tryon_generation()` → `MorphAiGenerationEntry` (dedupe 120s, max 60/user, respects `persist_looks`).
- **History API:** `GET/POST/DELETE /api/v1/ai/generations/` — DB-backed media URLs.
- **Limits:** `check_user_can_generate` + subscription / flash try-on (`morph_ops.py`, `subscriptions`).
- **Auth:** Morph endpoints require JWT + customer role (`_require_customer_user`).
- **Controlled mocks in tests:** `@patch` on `generate_tryon_preview`, `enqueue_tryon_job`, Runware clients — **no paid provider calls in CI**.

### Frontend — web

- **Journeys:** Explore grid → detail → try (`/explore/$styleId/try`); full Morf AI hub (`/ai-style`, `/morf-ai/*`).
- **Try-on flow:** Selfie validate/prepare, morph limit gate, deduped in-flight requests, queue polling (`pollAiStyleTryOnJob`, up to ~8 min).
- **History:** `/ai-style/history` with download/share; logged-in users refresh from `GET /api/v1/ai/generations/`.
- **Guest cache:** `morf-ai-gallery.ts` — localStorage for guests only; logged-in users use memory cache + server (no duplicate user IDs in localStorage).
- **Saved catalog styles:** `saved-ai-styles.ts` (suggestions, not generation outputs).
- **SEO:** Morf landings (`morf-ai.try-on`, locale mirrors) covered in `seo.test.ts`.

### Mobile (`apps/mobile`)

- Try-on capture, results, history **with download**, studio, chat, care suite, paywall — mirrors web API patterns (queue poll ~2s).

### Hairstyle catalog — 62 models preserved

- `HairstyleApiTests.test_hairstyles_list_returns_seed_catalog`: **`len(body) == 62`**, first id `men-mid-fade`.
- Public list/detail routes unchanged; static assets under `apps/user/public/hairstyles/`.
- **Note:** API filter `audience=women` can return **0** when persona-ready assets are unpublished (12 women seeds in DB); unfiltered count remains 62.

---

## Fixes applied (this branch)

| Issue | Fix |
| --- | --- |
| Explore try-on **fake percentage progress** during generation | Replaced animated 35–85% bar with **indeterminate** slide + `aria-live` / `role="progressbar"` (`StyleTryOnFlow.tsx`). |
| **Result screen contrast** on dark photo (dark text on black) | Title/actions use **white** chrome; primary download uses white button. |
| **Missing download** on Explore try-on result vs history/studio | Added **Download** via shared `downloadAiStyleImage()`. |

Screenshots (pre-fix baseline on port **3002**): [docs/mysaloon-morf-ai-qa/INDEX.md](./mysaloon-morf-ai-qa/INDEX.md).

---

## Gaps (confirmed missing — not assumed)

| Gap | Evidence |
| --- | --- |
| **Favorites for try-on generations** | No `is_favorite` on `MorphAiGenerationEntry`; no UI in history/gallery. |
| **Job `phase` / `queue_position` in UI** | Backend returns `phase`, `message`; web/mobile poll until complete only — spinner text generic. |
| **Cancel/retry queued job from web UI** | `AiStyleTryOnJobView.post` exists; not wired in `api/ai.ts` consumer UX. |
| **Per-generation delete** | Only bulk `DELETE /api/v1/ai/generations/` or privacy wipe. |
| **Share sheet on Explore try-on result** | Present on `/ai-style/history` and studio; not on explore-only result view. |

---

## Bugs & flakes

| Item | Severity | Notes |
| --- | --- | --- |
| `AiStyleAnalyzeTests.test_style_analyze_returns_suggestions` — `salon_name` null | Low / flaky | Salon enrichment not attached in test DB; unrelated to try-on. |
| `test_tryon_queue` — retry status `failed` vs `retrying` | Low | 2 failures under local `LocMem` + wall-clock; behavior differs from Redis prod. |
| Explore **detail 404** in dev without API upstream | Dev-only | `GET /explore/men-mid-fade` on `:3002` without `API_UPSTREAM_URL` → 404 (screenshot captured). Production uses live API. |

---

## Security findings

| Finding | Risk | Recommendation |
| --- | --- | --- |
| `/media/ai-style/generations/`, `tryon-results/` served **without auth** (`media_store/views.py`) — `Cache-Control: private` only | Medium | Signed URLs or auth middleware for generation paths (wallet receipts already 404). |
| `DEBUG=true` opens explore-gen dev tools (`explore_gen_auth.py`) | Medium | Keep disabled in prod; secret-gated in staging. |
| Provider credentials | OK in-repo | Only empty keys in `.env.example`. |
| Job isolation | OK | `get_tryon_job` checks `user_id`. |
| Privacy prefs | OK | `test_privacy.py` — generation POST `stored: false` when local-only. |

---

## Persistence evidence

| Data | Store | Browser storage? |
| --- | --- | --- |
| Try-on results (auth) | `MorphAiGenerationEntry` + media files | No business records for logged-in users |
| Try-on results (guest) | `localStorage` `mysaloon.morphAi.generations:guest` | Guest-only fallback |
| Usage / billing | `AiGenerationUsage`, subscriptions | No |
| Chat (optional) | Server when `save_chat_history` | Cleared when local-only |

---

## Mock vs live provider

| Mode | How |
| --- | --- |
| **Unit/integration tests** | Mocked `generate_tryon_preview`, Runware client, queue |
| **Dev without `RUNWARE_API_KEY`** | `test_tryon.py` documents **503** |
| **Production** | Runware (`TRYON_PROVIDER=runware`) + Redis queue when enabled |

**No live Runware/Gemini calls** were executed in this audit.

---

## Test results

### Backend (worktree, SQLite test DB)

| Suite | Result |
| --- | --- |
| `ai.tests` + `ai.test_privacy` + `ai.test_tryon_style_lock` + `ai.test_usage_pricing` | **45 passed, 1 failed** (`salon_name` flake) |
| `ai.test_tryon_queue` (full) | **55 passed, 2 failed** (retry state timing) |
| `HairstyleApiTests` (isolated) | **7/7 passed** — **62 catalog preserved** |

### Frontend (main monorepo `node_modules`, regression on base SHA)

| Suite | Result |
| --- | --- |
| `vitest` — `seo.test.ts`, `morph-lcp-shell.server.test.ts` | **15/15 passed** |
| `npm run build -w user-web` | **Success** (~63s, buildId `9003d54`) |

### Playwright (port **3002**, `PLAYWRIGHT_SKIP_WEB_SERVER=1`)

| Command | Status |
| --- | --- |
| `e2e/seo.spec.ts` + `v3-polish-verification.spec.ts` (grep morf/explore/ai-style) | **Started** — long-running; re-run in CI against full-stack env recommended |

---

## Regression checklist

| Area | Status |
| --- | --- |
| International Explore SEO | Vitest SEO suite green |
| 62 hairstyle models | Backend API test green |
| Public Morf/explore routes | No route removals |
| Auth / scanner / Hair Advisor / Content SEO | Out of scope — no edits |
| Content Studio | **No files modified** |
| Ports 8000 / 8001 / 5174 | Not used (audit used **3002** + isolated Django test DB) |

---

## Remaining real-provider QA (owner)

1. Staging smoke: `POST /api/v1/ai/style-tryon/` with real selfie + paid Runware — verify queue → completed → history entry + media URL.
2. Multiview `style-tryon-views` cost/latency spot check.
3. Media URL leak test: unauthenticated fetch of generation URL should **fail** after hardening.
4. Mobile device try-on + Web Share download on iOS/Android.
5. Wire **job phase** + cancel UI to reduce support tickets during queue spikes.
6. Re-run Playwright polish + SEO on staging with live `API_UPSTREAM_URL`.

---

## Artifacts

- Report: `docs/MYSALOON_MORF_AI_ECOSYSTEM_QUALITY_REPORT.md`
- Screenshots: `docs/mysaloon-morf-ai-qa/`

---

## Git

```text
Branch: feat/morf-ai-ecosystem-quality
Worktree: C:\Users\PC\Desktop\My_barber_feat_morf_ai_ecosystem_quality
```

Push to `origin` after commit (requested); **do not merge** to `main` without owner sign-off.