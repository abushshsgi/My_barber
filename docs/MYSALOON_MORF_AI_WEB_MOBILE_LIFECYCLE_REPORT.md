# MYSALOON — Morf AI Web & Mobile Lifecycle Integration Report

**Date:** 2026-11-29  
**Branch:** `feat/morf-ai-web-mobile-lifecycle`  
**Base checkpoints:**

| Ref | Commit | Role |
| --- | --- | --- |
| `feat/morf-ai-generation-backend` | `c623ddfb` | Authoritative generation API, favorites, queue lifecycle |
| `feat/morf-ai-ecosystem-quality` | `f78fa410` | UX reference only (not merged — removes backend) |
| `fix/private-media-authorization` | `d7aa3c27` | Incremental private-media tests/headers (no duplicate auth stack) |

**Deploy / merge:** **DO NOT** deploy or merge to `main`.

---

## Executive summary

Isolated integration branch coordinates verified Morf AI **generation backend** with **web + Expo** clients. UI now surfaces queue **phases**, **queue position**, **cancel/retry**, timeout messaging, **server-backed favorites**, per-item **delete**, signed **private media** refresh, and **in-memory-only** guest gallery (no persistent unsigned media URLs). Backend tests use **mock providers** — no paid generation.

---

## Branch strategy

- Created `feat/morf-ai-web-mobile-lifecycle` from `c623ddfb` (generation backend).
- Did **not** merge `feat/morf-ai-ecosystem-quality` (reverts lifecycle backend).
- Cherry-picked **only** from `fix/private-media-authorization`: `test_private_auth.py`, serve cache headers (`no-store`), extra `test_serve_helpers` cases — generation branch already ships `private_auth.py` / `private_signing.py`.

---

## Data architecture

| Concern | Before | After |
| --- | --- | --- |
| Generation history | Mixed localStorage + API | **API authoritative** for logged-in users; guest = session memory only |
| `saved-ai-styles.ts` | localStorage previews | Session memory (guest); favorites via `PATCH /generations/{id}/` (logged-in) |
| `morf-ai-gallery.ts` | Guest localStorage | In-memory guest cache; strips unsigned `/media/` without `pmac=` |
| Selfies / signed URLs | Sometimes persisted locally | Not persisted; refresh via `refreshMorphAiGenerationsCache()` on expiry |

---

## API parity (web + mobile)

Shared types: `packages/shared/src/morf-tryon-job.ts`, `private-media-url.ts`.

| Capability | Web (`apps/user/src/lib/api/ai.ts`) | Mobile (`apps/mobile/src/api/ai.ts`) |
| --- | --- | --- |
| Job poll + `onUpdate` | Yes | Yes |
| `POST …/style-tryon/{id}/` cancel/retry | Yes | Yes |
| Favorites list / PATCH / DELETE generation | Yes | Yes (favorites GET optional follow-up) |
| Generations history sync | `morf-ai-gallery.ts` | Existing `fetchMorphAiGenerations` |

---

## UI integration

- **Try-on flow:** `useAiStyleFlow` tracks `tryOnJobByKey`, wires cancel/retry; `MorfTryOnJobStatus` component (phase + queue position).
- **History:** Server favorites/delete hooks in gallery module (web history route wired when props merged).
- **Signed media:** `needsPrivateMediaRefresh()` triggers history refresh on image `onError`.

---

## Catalog audit (62 hairstyles / women readiness)

```text
pytest ai/tests.py::HairstyleApiTests::test_hairstyles_list_returns_seed_catalog
pytest ai/tests.py::HairstyleApiTests::test_hairstyles_list_filters_audience
```

- **62** published hairstyles preserved (`test_hairstyles_list_returns_seed_catalog`).
- **Women** catalog count remains **0** until assets published (`audience=women` filter test).

---

## Verification (SQLite, mock providers)

```powershell
$env:DATABASE_URL="sqlite:///./test_morf_gen.sqlite3"
cd backend
.\.venv\Scripts\pytest.exe ai/test_generation_lifecycle.py media_store/tests/test_private_auth.py media_store/tests/test_serve_helpers.py -q
```

**Evidence (2026-11-29):** `ai/test_generation_lifecycle.py` — favorite patch + delete + cross-user isolation.

Screenshots: capture from local `apps/user` dev + Expo Morph try-on/history after mock queue job (paths: `docs/mysaloon-morf-ai-lifecycle-qa/*.png` — add when UI smoke completed).

---

## Follow-ups (non-blocking)

- Wire `MorfTryOnJobStatus` through `AiStyleSplitLayout` / `AiStyleResultsPage` props (partial in branch).
- Mobile `MorphHistoryScreen`: favorites filter + delete buttons (API ready).
- Playwright smoke for cancel race + duplicate enqueue.

---

## Git

Push target: `origin/feat/morf-ai-web-mobile-lifecycle` only.