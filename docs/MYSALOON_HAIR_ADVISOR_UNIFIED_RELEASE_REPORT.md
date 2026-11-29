# MYSALOON — Unified Hair Advisor Release Report

**Date:** 2026-11-29  
**Worktree:** `C:\Users\PC\Desktop\My_barber_integration_hair_advisor_unified`  
**Branch:** `integration/clean-hair-advisor-user-rc`  
**Base requested:** `62e71519` (`chore(shared): export hair-advisor-intelligence entry point`)  
**Report HEAD:** `2ea3df22` (`feat(hair-advisor): unified integration completion fixes and release report`)

## Executive summary

This integration line ships **Hair Advisor end-to-end** (scanner PQ, verified catalog resolver, backend ingredient intelligence, admin studio, user web intelligence UI, Expo mobile parity) **without Content Studio P0 ancestry**. It preserves **Private Media Security** (`d7aa3c27`, `82ee714a` on branch history). No production deploy, no paid AI, and no main merge were performed in this pass.

---

## 1. Integration audit (commits)

| Source | Commit | Integrated into branch? | Notes |
|--------|--------|-------------------------|-------|
| Private media RC | `82ee714a`, `d7aa3c27`, `d8f5bca3` | Yes (ancestor) | Grant-based signed URLs |
| Scanner / catalog PQ | `cbfdfaff`, `6676445b`, `8bfc020a` | Yes | Resolver eval, Playwright JWT @8003 |
| Backend intelligence | `7750106c`, `3e6fab60` | Yes | Ingredient APIs, migrations `0005` |
| User web intelligence | `331a1c83`, `62e71519` | Yes | `@mybarber/shared` parser |
| Admin studio | `8ae7aec2` | **Cherry-picked** → `b40b59b3` | Parvarish catalog/ingredients/ops |
| Mobile user-mobile feat branch | `feat/hair-advisor-user-mobile-integration` | **Not merged** | Contains Content Studio CI ancestry — avoided |
| Completion fixes (this pass) | (pending commit) | Worktree only | Resolver path, GTIN unify, cache isolation, UI badges, mobile intel |

**Merge-base vs Content Studio P0:** `integration/clean-hair-advisor-user-rc` does **not** include `4e9e4623` (content-studio CMS) or downstream Content Studio commits from `feat/hair-advisor-user-mobile-integration`.

---

## 2. Migration dependencies (PostgreSQL source of truth)

Apply in order on PostgreSQL (`hair_advisor` app):

| Migration | Dependency |
|-----------|------------|
| `0001_initial` | — |
| `0002_product_verification` | `0001` |
| `0003_aggregation_jobs` | `0002` |
| `0004_hairscan_recognition_meta` | `0003` |
| `0005_ingredient_intelligence` | `0004` |

Upstream Django apps: `ai` (CareProduct), `accounts` (auth for scans/history). **No** catalog, analysis, ingredient knowledge, or scan history is stored as authoritative data in `localStorage` / `AsyncStorage` (API + PostgreSQL only; transient UI state and auth tokens allowed).

---

## 3. API contracts (Hair Advisor)

**Prefix:** `/api/v1/hair-advisor/` (see `backend/hair_advisor/urls.py`)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `scans/` | Create scan (barcode/image/manual) |
| GET | `scans/<uuid>/` | Scan detail + analysis envelope |
| POST | `scans/<uuid>/confirm-ingredients/` | User-confirmed INCI list |
| POST | `analyze/` | (Re)run analysis with versioning fields in result JSON |
| POST | `compare/` | Product comparison + `data_quality_note` |
| GET | `ingredients/detail/?inci=&product=` | Ingredient evidence (`evidence_status`, curated flags) |
| GET | `history/` | Care+ gated scan history (PostgreSQL) |

**Admin intelligence (staff):** `/api/v1/admin/hair-advisor/` — overview metrics, catalog RO, ingredient KB, unknown queue, verification, AI ops, audit (`admin_intelligence_views.py`, `admin_product_catalog_views.py`, studio routes under `admin.parvarish.*`).

**Analysis result intelligence (shared contract):** `packages/shared/src/hair-advisor-intelligence.ts` — `ingredient_resolution`, `uncertainty`, `verified_facts`, `generated_explanation`, `catalog_tier`, comparison `data_quality_note`.

**Resolver:** `resolve_product_by_barcode` — verified DB wins; external providers return **hints only** (`external_hint`, never auto-verified).

---

## 4. Fixes delivered in this pass

1. **`evaluate_resolver` manifest path** — resolves `hair_advisor/evaluation/fixtures/resolver_eval_manifest.json` via package root (fixes false `hair_advisor/hair_advisor/...` path).
2. **Resolver eval cache isolation** — `cache.clear()` per manifest row + `ProductResolverTests.setUp` (full-suite 6/6 PASS).
3. **GTIN validation unified** — `CareProductSerializer.validate_barcode` uses `hair_advisor.services.barcode.validate_barcode_checksum`; admin uses `@mybarber/scanner` via `retail-barcode.ts`.
4. **User INCI list** — known/unknown resolution badges from shared parser.
5. **Mobile** — Result/INCI/detail screens aligned with intelligence labels, provenance, evidence status (`@mybarber/shared`).

---

## 5. QA results (2026-11-29, local)

| Suite | Result | Notes |
|-------|--------|-------|
| `manage.py test hair_advisor` (SQLite, `MYSALOON_FORCE_SQLITE_TESTS=1`) | **73 tests — 71 passed, 2 skipped, 0 failed** | Full app suite |
| `evaluate_resolver --seed` | **6/6 PASS** | Via `test_product_resolver` |
| `evaluate_ingredient_intel` | **PASS** | After `migrate` on dev SQLite |
| `evaluate_scanner` (offline manifest) | **PASS** | Camera accuracy **NOT MEASURED** (no photo fixtures) |
| `@mybarber/scanner` vitest | **15/15 PASS** | GTIN normalization |
| `apps/user` vitest | **95 passed, 8 failed, 3 skipped** | Failures: `face-profile.test.ts`, `first-visit-onboarding.test.ts` (pre-existing, non–Hair Advisor) |
| `apps/user` production build | **OK** | Nitro + `buildId` |
| `apps/admin` production build | **OK** | Vite client bundle |
| Playwright `hair-advisor-scanner.spec.ts` | **6/6 PASS** | Isolated API `127.0.0.1:8003`, dev web `3000` |
| `apps/mobile` `tsc --noEmit` | **FAIL (repo-wide)** | Unrelated wallet/morph errors + pre-existing hair scan `absoluteFillObject` typo; **not** introduced by this pass |
| PostgreSQL CI workflow | **Not run locally** | Docker unavailable; workflow updated to include integration branch |

### Screenshots (captured)

| File | Context |
|------|---------|
| `docs/mysaloon-v3-qa/screenshots/scanner-pq/scanner-chrome-isolated-jwt.png` | User Smart Scanner (isolated JWT) |
| `docs/mysaloon-v3-qa/screenshots/scanner-pq/history-empty-isolated-jwt.png` | User history empty state |

**Admin:** production build verified; **no** isolated admin Playwright session captured in this pass (login-required routes).

**Mobile device QA:** **Not performed** (no physical device or emulator run in this pass).

---

## 6. Worktree & ports

| Resource | Value |
|----------|-------|
| Worktree path | `My_barber_integration_hair_advisor_unified` |
| Recommended user dev port | `3012` (optional; Playwright used `3000` when free) |
| Isolated Playwright API | `8003` |

Other active worktrees were not modified.

---

## 7. Remaining device / staging QA

1. Physical camera barcode + label OCR on iOS/Android Expo builds.
2. Admin parvarish studio smoke with real staff JWT (catalog pagination, unknown-ingredient queue).
3. PostgreSQL migration + `test_admin_studio_api` on GitHub Actions (`hair-advisor-postgres.yml`).
4. Collect real product photo dataset for `evaluate_scanner` accuracy gates (≥30 catalog-present samples).
5. Repair unrelated `apps/mobile` TypeScript baseline before treating mobile `tsc` as release gate.

---

## 8. Out of scope (explicit)

- Content Studio merge or CI ancestry from `feat/hair-advisor-user-mobile-integration`
- Production deploy, `main` merge, paid Gemini calls, or production data mutation
- Private media regression beyond preserved commits on this branch

---

## 9. Push checklist

After final commit on `integration/clean-hair-advisor-user-rc`:

```bash
cd C:/Users/PC/Desktop/My_barber_integration_hair_advisor_unified
git push origin integration/clean-hair-advisor-user-rc
```

Verify remote branch ancestry excludes Content Studio P0 before any downstream merge proposal.