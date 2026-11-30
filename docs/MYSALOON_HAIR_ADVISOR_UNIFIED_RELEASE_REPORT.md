# MYSALOON — Unified Hair Advisor Release Report

**Program:** Hair Advisor **B1 FINAL ACCEPTANCE**  
**Date:** 2026-11-30  
**Worktree:** `C:\Users\PC\Desktop\My_barber_integration_hair_advisor_unified`  
**Branch:** `integration/clean-hair-advisor-user-rc`  
**B0 baseline (preserved, not reset):** `62e71519` (`chore(shared): export hair-advisor-intelligence entry point`)  
**Prior report pin:** `fffb84f1` (`docs: pin unified hair advisor release report HEAD SHA`)  
**Integration completion:** `2ea3df22` (`feat(hair-advisor): unified integration completion fixes and release report`)

## Executive summary (B1 gates)

| Gate | Verdict | Evidence |
|------|---------|----------|
| Worktree / route integrity | **PASS** | `routeTree.gen.ts` WIP is CRLF-only (no semantic diff vs `HEAD`); admin Parvarish + user care/scanner routes present |
| Content Studio ancestry | **PASS** | `4e9e4623` **not** an ancestor of integration branch |
| B0 baseline preserved | **PASS** | `62e71519` **is** an ancestor |
| PostgreSQL 16 CI (`0005`) | **BLOCKED (local)** | No Docker / `psql` / `gh` on QA host; workflow documented, not executed here |
| Production catalog inventory | **BLOCKED** | No authorized `DATABASE_URL`; local SQLite smoke only (zeros — not production) |
| Backend intelligence | **PASS** | `hair_advisor` 73 tests OK (SQLite); targeted admin/intel/catalog 15 OK; resolver 6/6 |
| Admin Studio (API) | **PASS** | Covered by `test_admin_studio_api` + `test_admin_intelligence` |
| Admin Studio (UI screenshots) | **FAIL / GAP** | Build OK; no staff-JWT Playwright admin session in this pass |
| User web scanner / history | **PASS** | Playwright `hair-advisor-scanner.spec.ts` **6/6**; builds OK |
| Mobile contract parity | **PARTIAL** | `tsc --noEmit` fails on unrelated wallet/morph baseline (pre-existing) |
| Scanner regression (automated) | **PASS** | Offline manifest + unit suite inside `manage.py test hair_advisor` |
| Physical device scanner | **PENDING** | No iOS/Android device evidence |
| Private media security | **PASS** | `media_store` private-auth tests **22/22** OK (unchanged contract) |
| User vitest (full) | **PARTIAL** | **95 passed, 8 failed, 3 skipped** — failures are `face-profile` / `first-visit-onboarding` (`localStorage` undefined in Node vitest); same files exist at B0; **not Hair Advisor** |

**Release posture:** B1 is **technically ready for staging** on Postgres + production catalog readout + admin UI screenshots + device QA. **Not** approved for production deploy from this pass.

---

## Candidate SHA

| Label | SHA | Notes |
|-------|-----|-------|
| **Acceptance base (continue-from)** | `fffb84f1` | Branch tip before B1 evidence refresh |
| **B1 candidate (report + gates)** | `7ec51f4b` | `docs: B1 final acceptance gates and local QA evidence` |
| **Branch tip (report pin)** | `575fd8f0` | `docs: pin B1 candidate SHA 7ec51f4b in unified report` |

Verify B1 gate commit: `git merge-base --is-ancestor 7ec51f4b integration/clean-hair-advisor-user-rc`  
Verify branch tip: `git rev-parse integration/clean-hair-advisor-user-rc` → `575fd8f0214085d69d360d01cc0084e69dd33abf`

---

## 1. Worktree integrity — `routeTree.gen.ts`

| App | Working tree | Semantic diff | Routes verified |
|-----|--------------|---------------|-----------------|
| `apps/admin` | Modified (CRLF) | **None** (`git diff --ignore-cr-at-eol` empty) | `/admin/parvarish/*` (catalog, ingredients, unknown-ingredients, verification, operations, …) |
| `apps/user` | Modified (CRLF) | **None** | `/ai-style/care/ingredient/*`, products, result, inci, pick, recover |

**Action taken:** WIP **preserved** (not reset). Another agent’s line-ending-only edits kept; no blind checkout.

---

## 2. PostgreSQL 16 — migration `0005_ingredient_intelligence`

**Workflow:** `.github/workflows/hair-advisor-postgres.yml`  
**Triggers:** `integration/clean-hair-advisor-user-rc`, backend intel/admin feat branches.

**Intended CI steps:**

```text
postgres:16 → TEST_DATABASE_URL=postgres://test:test@localhost:5432/test
python manage.py migrate hair_advisor --noinput
python manage.py test hair_advisor.tests.test_admin_studio_api hair_advisor.tests.test_admin_intelligence
```

### Local execution (2026-11-30)

| Check | Result |
|-------|--------|
| Docker Desktop / `docker` | **Not installed** on QA host |
| `psql` / `pg_isready` | **Not on PATH** |
| `gh run list --workflow=hair-advisor-postgres.yml` | **`gh` not installed** |
| Origin MCP `checks_read` | **No Origin namespace** for this repo |

**Gap:** No fresh Postgres 16 upgrade run from `0004` → `0005` with seeded production-like rows on this machine. CI evidence must be taken from **GitHub Actions** (workflow `hair-advisor-postgres.yml` on `integration/clean-hair-advisor-user-rc`; `gh` not installed on this host).

### Migration semantics (code review)

`0005` is **forward additive** on PostgreSQL:

- New nullable/blank-default columns on `HairAnalysis` (`input_fingerprint`, `prompt_version`) and `Ingredient` (`data_quality_status`, `multilingual_names`, `source_verified_at`).
- New table `UnknownIngredientOccurrence` (no destructive alters on existing scan/history tables).

**Data preservation (forward migrate):** Existing `hair_advisor` scans, analyses, ingredients, and verification rows **remain**; new columns backfill to defaults; unknown queue starts empty until ingestion.

**Rollback limits:** Reversing `0005` would drop `UnknownIngredientOccurrence` and new columns — **loss of intelligence metadata and unknown-queue rows**, not core scan rows. Production rollback should use **DB backup** (`pg_dump`) before migrate, not ad-hoc reverse.

**SQLite parity (local):** Full `hair_advisor` suite (73 tests) exercises APIs post-migrate on ephemeral SQLite DBs; does **not** substitute Postgres 16 CI.

---

## 3. Product catalog inventory (READ-ONLY)

**Command:** `python manage.py catalog_inventory` (`hair_advisor/management/commands/catalog_inventory.py`)

| Environment | Artifact | Result |
|-------------|----------|--------|
| **Production** | — | **NOT RUN** — requires owner-approved `DATABASE_URL` + `CATALOG_INVENTORY_ALLOW_PROD=1` |
| Local SQLite (dev DB) | `backend/hair_advisor/evaluation/reports/catalog_inventory_b1_local.json` | All counts **0** (empty dev DB) |

**Do not use local zeros as product metrics.** For production, run:

```bash
CATALOG_INVENTORY_ALLOW_PROD=1 python manage.py catalog_inventory --pretty \
  --json-out hair_advisor/evaluation/reports/catalog_inventory_prod.json
```

Expected metric families (when authorized): verified products, GTIN coverage, invalid barcodes, ingredient coverage, provenance, unknown ingredients, duplicates, verification backlog (`MYSALOON_VERIFIED_PRODUCT_DATABASE_REPORT.md`).

---

## 4. Backend verification (automated)

| Concern | Coverage |
|---------|----------|
| Aliases / unknown handling | `test_admin_intelligence`, unknown-ingredient admin API tests |
| Multilingual ingredient fields | Migration `0005` + ingredient patch tests |
| Analysis fingerprints / prompt versioning | `test_ingredient_resolution` (`analysis_input_fingerprint`) |
| Deterministic analysis / explanations | `test_explanation`, scan/analyze API tests |
| Schema validation | Serializers + scan/create tests |
| Comparison uncertainty | Compare endpoint tests (`data_quality_note` contract) |
| Care+ subscription gates | `test_scan_api` (history gate; skips if morph_care unavailable) |
| User isolation | `test_permissions`, scan ownership tests |
| Catalog inventory metrics | `test_catalog_inventory` |
| Barcode / resolver | `test_scanner_barcode_normalize`, resolver eval **6/6** embedded in suite |

**Paid AI:** No live Gemini calls in tests (mocked / offline fixtures).

---

## 5. Admin Studio QA

| Surface | API tests | UI build | Live screenshots |
|---------|-----------|----------|------------------|
| Overview KPIs | OK | OK | **Not captured** |
| Catalog list / edit | OK | OK | **Not captured** |
| Ingredient KB | OK | OK | **Not captured** |
| Unknown queue | OK | OK | **Not captured** |
| Verification workflow | OK (existing) | OK | **Not captured** |
| AI ops / audit / permissions | OK (metadata-only ops list) | OK | **Not captured** |

`apps/admin` production build: **OK** (2026-11-30).

**To close gap:** `npm run dev:admin` + staff JWT → Parvarish tabs; capture per `MYSALOON_HAIR_ADVISOR_ADMIN_STUDIO_REPORT.md` § Screenshots.

---

## 6. User web / mobile contract parity

| Area | Web | Mobile |
|------|-----|--------|
| Scanner chrome, modes, demo result | Playwright **PASS** | **PENDING** device |
| Badges, INCI, provenance, comparison | Vitest hair-advisor libs **PASS**; build **OK** (`buildId=fffb84f`) | Align with `@mybarber/shared` (code on branch; `tsc` baseline FAIL) |
| History / Care+ gating | Playwright history empty + API JWT **PASS** | **PENDING** |
| UZ / RU / EN copy | Playwright matchers tri-locale | **PENDING** device locale |

**Shared contract:** `packages/shared/src/hair-advisor-intelligence.ts`

---

## 7. Scanner regression

| Suite | 2026-11-30 result |
|-------|-------------------|
| `manage.py test hair_advisor` | **73 OK** (2 skipped) |
| Embedded `evaluate_resolver` | **6/6 PASS** |
| Offline `evaluate_scanner` | **PASS** (fixtures only) |
| `@mybarber/scanner` vitest | **15/15 PASS** |
| Playwright `hair-advisor-scanner.spec.ts` | **6/6 PASS** (~60s) |

**Camera accuracy:** `NOT MEASURED` — see `docs/HAIR_ADVISOR_SCANNER_V3_ACCURACY_REPORT.md` (no on-disk product photo dataset).

---

## 8. Regression notes — vitest face-profile / onboarding

Eight failures in `apps/user` vitest:

- `src/lib/face-profile.test.ts` (4)
- `src/lib/first-visit-onboarding.test.ts` (4)

**Root cause:** Node 22+ vitest environment without `localStorage` (`ExperimentalWarning: localStorage is not available`). Tests call `localStorage.clear()` / `removeItem` on undefined.

**vs B0 (`62e71519`):** Same test files present; failure class is **environment/tooling**, not integration regressions. Hair Advisor-specific tests all pass.

---

## 9. Screenshots (verified artifacts)

| File | Context | Captured |
|------|---------|----------|
| `docs/mysaloon-v3-qa/screenshots/scanner-pq/scanner-chrome-isolated-jwt.png` | User Smart Scanner + isolated JWT | **2026-11-30** (Playwright) |
| `docs/mysaloon-v3-qa/screenshots/scanner-pq/history-empty-isolated-jwt.png` | Care+ history empty state | **2026-11-30** (Playwright) |

**Admin studio:** No new PNGs in this pass (login-required).

---

## 10. Remaining device / staging blockers

1. **PostgreSQL 16 CI** on GitHub for `integration/clean-hair-advisor-user-rc` after push.
2. **Production `catalog_inventory`** with `CATALOG_INVENTORY_ALLOW_PROD=1`.
3. **Admin Parvarish** authenticated screenshot set.
4. **Physical iOS/Android** barcode + label OCR (**PENDING**).
5. Real product photo dataset for scanner accuracy gates (≥30 catalog-present samples).
6. Repair unrelated `apps/mobile` `tsc` baseline before mobile release gate.

---

## 11. Integration audit (commits) — unchanged lineage

| Source | Commit | Integrated? |
|--------|--------|-------------|
| Private media RC | `82ee714a`, `d7aa3c27`, `d8f5bca3` | Yes (ancestor) |
| Scanner / catalog PQ | `cbfdfaff`, `6676445b`, `8bfc020a` | Yes |
| Backend intelligence | `7750106c`, `3e6fab60` | Yes (`0005`) |
| User web intelligence | `331a1c83`, `62e71519` | Yes |
| Admin studio | `8ae7aec2` → `b40b59b3` | Cherry-picked |
| Mobile feat w/ Content Studio CI | `feat/hair-advisor-user-mobile-integration` | **Avoided** |

---

## 12. Out of scope (explicit)

- Content Studio merge or ancestry
- Production deploy, `main` merge, paid Gemini, production DB mutation
- Fabricated catalog counts or medical claims from cosmetic analysis

---

## 13. Push checklist

```bash
cd C:/Users/PC/Desktop/My_barber_integration_hair_advisor_unified
git push origin integration/clean-hair-advisor-user-rc
```

Then confirm `hair-advisor-postgres.yml` on the pushed SHA.