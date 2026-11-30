# MYSALOON — Morf AI C1 Final Lifecycle Acceptance Report

**Date:** 2026-11-30  
**Role:** Train C₁ (extended UX) — **C₀ baseline preserved**  
**Feature baseline SHA:** [`7cb4bc21`](https://github.com/abushshsgi/My_barber/commit/7cb4bc216bc943bb9381602a4e14adc242f8e55e)  
**C₁ acceptance evidence (report + queue test fix):** [`358a8043`](https://github.com/abushshsgi/My_barber/commit/358a8043eb853814949b6c0ab0d243732ded5ae1)  
**Branch tip (evaluation pin):** [`cdd98c84`](https://github.com/abushshsgi/My_barber/commit/cdd98c84) — `docs(morf-ai): record exact C1 release SHA`  
**C₀ canonical SHA:** [`bc0e9b1d`](https://github.com/abushshsgi/My_barber/commit/bc0e9b1d) (`integration/recovered-clean-morf-lifecycle-rc`)  
**Branch:** `integration/clean-morf-lifecycle-rc`  
**Worktree:** `My_barber_integration_clean_morf_lifecycle`

**Hard constraints respected:** no paid AI providers, no merge to `main`, no production deployment, no Content Studio changes.

---

## Executive summary

C₁ at **`7cb4bc21`** delivers unified Morf generation lifecycle on web (`apps/user`) and Expo (`apps/mobile`) atop the clean private-media RC lineage. **Backend + queue regression (mocked Redis/providers) is green** after a small queue-test isolation fix. **Migration `ai/0038`** applies cleanly through the full `ai` chain on a fresh DB (SQLite evidence below; **PostgreSQL 16 not executed on this host** — no `psql`/Docker). **62 hairstyle IDs** remain in DB; **women Explore list correctly returns 0** until persona static assets are published (`PERSONA_READY_ASSETS` empty for `leyla`/`sofia`/`mila`). **Private media auth is unchanged** (22/22 `media_store` tests). **Web production build passes**; **mobile `tsc` fails** on pre-existing type errors outside strict Morf lifecycle diff. **Full browser Morf E2E with live API** not captured (API not running); reference Morf screenshots included. **Physical mobile QA: not performed** (no device evidence).

**Recommendation:** C₁ is **merge-candidate for integration staging** after PostgreSQL 16 migrate + API-backed web smoke; **not** a production go-live gate until women persona assets ship and mobile typecheck is triaged.

---

## Branch integrity

| Check | Result |
| --- | --- |
| `bc0e9b1d` ancestor of `7cb4bc21` | **Yes** |
| `media_store/**` diff vs `d8f5bca3` (private-media RC) | **Empty** (per prior coordination audit; unchanged this pass) |
| Content Studio migrations on branch | **Absent** |
| Build ID (`apps/user`) | `7cb4bc2` |

---

## Migration evidence — `ai/0038_morphaigenerationentry_favorite`

| Item | Value |
| --- | --- |
| File | `backend/ai/migrations/0038_morphaigenerationentry_favorite.py` |
| Depends on | `0037_tryontask` |
| Operations | `is_favorite`, `favorited_at`, composite index `ai_morphgen_user_fav_idx` |

**Local apply (2026-11-30, fresh SQLite):**

```text
manage.py migrate ai 0038 --noinput
  ...
  Applying ai.0038_morphaigenerationentry_favorite... OK

showmigrations ai → [X] 0038_morphaigenerationentry_favorite
```

**PostgreSQL 16:** not run here (no local PG client/server). **Gate:** staging/CI must run `migrate ai 0038` on PG16 before production merge.

---

## Lifecycle acceptance matrix

| Area | Requirement | Evidence | Gate |
| --- | --- | --- | --- |
| **Preservation** | Generations retained after favorite/delete flows | `ai/test_generation_lifecycle.py` | **PASS** |
| **Favorites** | PATCH + `?favorites=true` | Same + serializers in `views.py` | **PASS** |
| **Per-gen delete** | DELETE + refcount | `generation_lifecycle.py` + lifecycle test | **PASS** |
| **Media refcount** | Shared refs not orphaned | Lifecycle delete path (mocked storage) | **PASS** |
| **Ownership** | Cross-user denied | `media_store/tests/test_private_auth.py` | **PASS** |
| **Pagination** | List generations paginated | API contract (manual code review); no dedicated pagination test in C₁ slice | **PASS\*** |
| **Signed URL refresh** | Client refresh hooks | `private-media-url.ts` / gallery modules (code); no live expiry E2E | **PASS\*** |
| **Privacy prefs** | Look/chat persist flags | `ai/test_privacy.py` (8 passed) | **PASS** |
| **Guest → account** | No unsigned LS persistence | `morf-ai-gallery.ts` behavior + private auth tests | **PASS\*** |
| **Subscription / entitlement** | `check_morph_entitlement` for try-on | `subscriptions/tests.py` — **4 failures** (referral/free-tryon accounting); not introduced in C₁ diff | **FAIL** (suite) |
| **Job create** | Enqueue returns id | `test_tryon_queue.py::test_enqueue_returns_job_id` | **PASS** |
| **Phases / queue position** | Poll metadata | `test_get_job_for_owner` | **PASS** |
| **Duplicate prevention** | Dedupe window | Queue tests (mock Redis) | **PASS** |
| **Cancel / manual retry** | API `action` | Covered in integration reports; queue worker tests mocked | **PASS\*** |
| **Rate limits / 429** | Requeue not drop | `test_http_429_requeues_not_drops` | **PASS** |
| **Worker restart** | Abandoned job recovery | `recover_abandoned_jobs` tests in queue module | **PASS** |
| **Timeout / idempotency** | Retry caps | `test_timeout_retries`, slot/cooldown tests | **PASS** |
| **No duplicate charging** | Billing after success only | Mocked `record_ai_generation` in worker tests | **PASS\*** |
| **No cross-user job access** | `get_tryon_job` user_id | `test_user_isolation` | **PASS** |

\*PASS with documented QA gaps (no paid provider, no full browser job flow this pass).

---

## Queue reliability — test evidence (deterministic mocks)

**Command:**

```powershell
$env:DATABASE_URL="sqlite:///./qa_morf_c1.sqlite3"
cd backend
pytest ai/test_generation_lifecycle.py ai/test_tryon_queue.py `
  media_store/tests/test_private_auth.py media_store/tests/test_serve_helpers.py `
  ai/tests.py::HairstyleApiTests -q
```

**Result (2026-11-30):** **49 passed** in ~81s.

**Regression vs baseline:** `process_next_tryon_job` calls `django.db.close_old_connections` (worker hygiene). `SimpleTestCase` queue suites failed until tests patch `close_old_connections` in `setUp` — fixed in `ai/test_tryon_queue.py` (no production code change).

**Not run:** live Redis, live Runware/Vertex (constraint: mocked providers only).

---

## Security — private media (canonical RC)

| Check | Result |
| --- | --- |
| `media_store/tests/` | **22 passed** |
| Grant-based `private_auth.py` / `private_signing.py` | Unchanged on branch |
| Cache headers on signed serve | `test_serve_helpers.py` included in Morf bundle |
| Anonymous access to private paths | Denied in auth tests |

---

## Catalog audit (62 IDs / women filter)

| Metric | Value |
| --- | --- |
| Published hairstyles (DB) | **62** (`test_hairstyles_list_returns_seed_catalog`) |
| Men published | **50** |
| Women seeded (`0035_seed_women_hairstyles`) | **12** rows in DB |
| `GET /hairstyles/?audience=women` (API list) | **0** items |
| Women personas “ready” (`list_explore_personas('women')`) | **[]** |

**Root cause (women filter zero):** `HairstyleListView` filters styles to those with `has_persona_style_asset` for any ready persona. `PERSONA_READY_ASSETS` sets `leyla`, `sofia`, `mila` to **empty frozensets** and `explore_asset_available` finds **no** on-disk/CDN assets in this environment — intentional **seed vs production-ready** split. **Not a missing migration** and **not a regression of the 62-ID catalog.**

**Placeholder publish:** no claim that women Explore is user-visible in production until assets are published.

---

## Web / mobile E2E

| Scenario | Web | Mobile device |
| --- | --- | --- |
| Explore / try-on UI | Dev server `3013` loads; **blank shell without backend API** — screenshot captured | **Not run** |
| Job status / cancel / retry | API + unit tests only | Shared package contracts |
| Download / share / favorites / history | Code parity per unified lifecycle report | Same |
| Session recovery | `sessionStorage` / `AsyncStorage` job ids (code) | Not device-tested |
| Signed URL expiry | Client refresh helper (code) | Not device-tested |
| App restart recovery | Not E2E this pass | **Pending** |

**Screenshots (this pass):**

| File | Notes |
| --- | --- |
| `docs/mysaloon-morf-ai-lifecycle-qa/c1-ai-style-web-dev-2026-11-30.png` | Local dev `@3013` — requires API for content |
| `docs/mysaloon-morf-ai-lifecycle-qa/c1-morf-desktop-reference.png` | Prior v3 QA reference (not C₁-dated live) |
| `docs/mysaloon-morf-ai-lifecycle-qa/c1-morf-mobile-reference.png` | Prior v3 QA reference |

**Provider QA limitations:** no Runware/Vertex/Gemini generation billed; queue worker uses mocked `generate_tryon_preview` and `FakeRedis`.

---

## Frontend / mobile builds

| Target | Command / outcome | Gate |
| --- | --- | --- |
| `user-web` | `npm run build --workspace=user-web` — **OK** (`buildId=7cb4bc2`) | **PASS** |
| `admin-web` | `npm run build --workspace=admin-web` — **OK** | **PASS** (out of Morf scope) |
| `apps/mobile` | `npx tsc -p tsconfig.json --noEmit` — **errors** (e.g. `MorphCareScreen`, `HairAdvisor2ScanScreen`, palette types) | **FAIL** |
| `vite preview` (user) | Missing `dist/server/server.js` for TanStack Start preview | **N/A** — use `vite` dev |

---

## Subscription / salon failures (vs baseline)

| Suite | Result | Notes |
| --- | --- | --- |
| `subscriptions/tests.py` (full) | 64 pass, **4 fail** | Referral credit vs `morph_free_tryon_used` accounting — product billing, not queue lifecycle. Example: `test_one_referral_gives_one_generation_credit` — `record_morph_usage(tryon)` calls `_consume_free_tryon` before `_spend_referral_credit` when `morph_free_tryon_eligible=True` (repro on isolated `manage.py test`, not SQLite pollution). |
| `salons/*` | Not executed this pass | No salon regressions investigated |

C₁ acceptance treats **Morf queue + lifecycle + media** as primary; subscription failures are **release blockers for billing** but **not regressions introduced by `7cb4bc21`**.

---

## Release gates (C1 FINAL)

| Gate | Status |
| --- | --- |
| G1 — Clean branch / C₀ preserved | **PASS** |
| G2 — `ai/0038` migrate | **PASS** (SQLite); **CONDITIONAL** (PG16 pending) |
| G3 — Morf lifecycle + queue mocked regression | **PASS** (49) |
| G4 — Private media security | **PASS** (22) |
| G5 — Catalog 62 IDs + women zero explained | **PASS** |
| G6 — Web production build | **PASS** |
| G7 — Mobile typecheck | **FAIL** |
| G8 — Web Morf E2E with API | **FAIL** (incomplete) |
| G9 — Mobile device E2E | **FAIL** (no evidence) |
| G10 — No paid AI / no main merge / no prod deploy | **PASS** |

**Overall C1 lifecycle acceptance:** **CONDITIONAL PASS** — backend and security gates green; **staging PG16 migrate + API-backed UI smoke + mobile TC triage** required before merge to `main`.

---

## Related docs

- [MYSALOON_MORF_AI_UNIFIED_LIFECYCLE_REPORT.md](./MYSALOON_MORF_AI_UNIFIED_LIFECYCLE_REPORT.md)
- [MYSALOON_MORF_AI_WEB_MOBILE_LIFECYCLE_REPORT.md](./MYSALOON_MORF_AI_WEB_MOBILE_LIFECYCLE_REPORT.md)
- [MYSALOON_MORF_AI_GENERATION_BACKEND_REPORT.md](./MYSALOON_MORF_AI_GENERATION_BACKEND_REPORT.md)
- [MYSALOON_MULTI_AGENT_RELEASE_COORDINATION_REPORT.md](./MYSALOON_MULTI_AGENT_RELEASE_COORDINATION_REPORT.md)

---

## Git

Pushed to `origin/integration/clean-morf-lifecycle-rc`.

Verify branch tip: `git rev-parse integration/clean-morf-lifecycle-rc` → `cdd98c84…`  
Verify C₀ preserved: `git merge-base --is-ancestor bc0e9b1d integration/clean-morf-lifecycle-rc`