# MYSALOON — Morf AI Unified Web & Mobile Lifecycle Report

**Date:** 2026-11-29  
**Branch:** `integration/clean-morf-lifecycle-rc`  
**Checkpoint:** `bc0e9b1d` (continued on dedicated worktree)  
**Deploy / merge:** **DO NOT** merge to `main`, deploy production, or run paid AI jobs.

---

## Executive summary

Completed Morf AI **generation lifecycle** parity for **web (`apps/user`)** and **Expo (`apps/mobile`)** on the clean integration branch. PostgreSQL + Django remain the source of truth. Canonical **grant-based private media signing** (`media_store/private_auth.py`, `private_signing.py`) is unchanged. Guest generation history and catalog favorites no longer persist private media in `localStorage`; session memory and API hydration replace legacy caches.

---

## Branch & worktree

| Item | Value |
| --- | --- |
| Integration branch | `integration/clean-morf-lifecycle-rc` |
| Worktree | `My_barber_integration_clean_morf_lifecycle` |
| Base | Generation backend on private-media RC (`d8f5bca3` lineage) |
| Excluded | CMS / Content Studio, `feat/morf-ai-ecosystem-quality` backend rollback |

---

## Deliverables (requirements 1–12)

| # | Requirement | Status | Notes |
| --- | --- | --- | --- |
| 1 | Server-backed generation favorites | Done | `PATCH /api/v1/ai/generations/{id}/`, `GET ?favorites=true` |
| 2 | Favorites filter + gallery sync | Done | Web history + mobile `MorphHistoryScreen` |
| 3 | Per-generation delete + confirm | Done | `DELETE` + safe media refcount (`generation_lifecycle.py`) |
| 4 | Shared-media reference handling | Done | Backend refcount; no orphan deletes |
| 5 | Real job phases + queue position | Done | Poll surfaces `phase`, `queue_position`, `message` |
| 6 | Cancel / retry | Done | `POST …/style-tryon/{id}/` `action` |
| 7 | Job recovery (nav / restart) | Done | Web `sessionStorage` job ids; mobile `AsyncStorage` |
| 8 | Signed URL expiry refresh | Done | `needsPrivateMediaRefresh()` → gallery refresh |
| 9 | Explore try-on download + share | Done | `StyleTryOnFlow` result actions |
| 10 | Ecosystem UI (selective) | Done | `MorfTryOnJobStatus`, phase copy from shared package |
| 11 | Expo mobile parity | Done | History favorites/delete; job poll callbacks |
| 12 | Catalog saved-styles → backend | Done | `saved-ai-styles.ts` → server favorites; legacy LS purged |

---

## Data architecture

| Concern | Before | After |
| --- | --- | --- |
| Guest generation gallery | `localStorage` | In-memory only (`morf-ai-gallery.ts`) |
| Logged-in gallery | API + memory | API authoritative |
| Saved catalog styles | `localStorage` previews | Server `is_favorite` + in-memory id set |
| Active try-on jobs | Lost on refresh | Session job id (no image payload) |
| Private selfies | Sometimes cached locally | Not written to `localStorage` |

---

## Private media (canonical)

Preserved implementation from RC:

- `backend/media_store/private_auth.py` — grant / session authorization  
- `backend/media_store/private_signing.py` — `pmac` + `pexp`  
- Tests: `media_store/tests/test_private_auth.py` (included in QA run)

No reintroduction of legacy unsigned `/media/` persistence in guest gallery.

---

## QA evidence

**Backend (SQLite, mock providers — no paid generation):**

```powershell
$env:DATABASE_URL="sqlite:///./test_morf_unified.sqlite3"
cd backend
pytest ai/test_generation_lifecycle.py media_store/tests/test_private_auth.py media_store/tests/test_serve_helpers.py `
  ai/tests.py::HairstyleApiTests::test_hairstyles_list_returns_seed_catalog `
  ai/tests.py::HairstyleApiTests::test_hairstyles_list_filters_audience -q
```

**Result (2026-11-29):** **25 passed** in ~70s.

| Check | Result |
| --- | --- |
| Generation favorite / delete / isolation | Pass |
| Private media auth | Pass |
| Hairstyle catalog count | **62** (seed test) |
| Women catalog `audience=women` | **0** until assets published (expected) |

**Web screenshots:** capture from local `apps/user` dev after mock try-on (suggested path: `docs/mysaloon-morf-ai-lifecycle-qa/`).

**Mobile device / live provider:** not run in this pass — API parity covered by shared contracts + mocked backend tests. Schedule device smoke separately.

---

## API parity matrix

| Capability | Web | Mobile |
| --- | --- | --- |
| Try-on enqueue + 202 job poll | Yes | Yes |
| `onUpdate` phase / queue | Yes | Yes |
| Cancel / retry job | Yes | Yes |
| Generations CRUD + favorites filter | Yes | Yes |
| Explore result download / share | Yes | Yes (history download/share existing) |

Shared: `packages/shared/src/morf-tryon-job.ts`, `private-media-url.ts`.

---

## Git

Push target: `origin/integration/clean-morf-lifecycle-rc` only.

---

## Related docs

- [MYSALOON_MORF_AI_WEB_MOBILE_LIFECYCLE_REPORT.md](./MYSALOON_MORF_AI_WEB_MOBILE_LIFECYCLE_REPORT.md) — prior partial integration note  
- [MYSALOON_MORF_AI_GENERATION_BACKEND_REPORT.md](./MYSALOON_MORF_AI_GENERATION_BACKEND_REPORT.md) — API reference  
- [MYSALOON_PRIVATE_MEDIA_SECURITY_RELEASE_REPORT.md](./MYSALOON_PRIVATE_MEDIA_SECURITY_RELEASE_REPORT.md) — RC security scope