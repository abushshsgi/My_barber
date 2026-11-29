# MySaloon — Verified Product Database & Scanner Data Quality Report

**Date:** 2026-11-29  
**Branch:** `feat/scanner-hair-advisor-production-quality`  
**Base commit (prior):** `6246a441`  
**Worktree:** `C:\Users\PC\Desktop\My_barber_feat_scanner_hair_advisor`  
**Scope:** Catalog data quality, ingestion policy, resolver accuracy (not scanner UI redesign).

**Production catalog rows:** **Not measured in this session** — owner agent has no authorized production `DATABASE_URL` on the Windows QA host. Metrics below include **code audit**, **resolver evaluation (6/6)**, and **local empty SQLite inventory** as a pipeline smoke. **Do not treat empty counts as production truth.**

---

## Executive summary

| Area | Status |
|------|--------|
| Verified-first resolver | **Enforced** — external OBF/UPC return `found=False` + optional `external_hint` |
| Auto-publish from external | **Blocked** — `publishing.publish_candidate` + admin approve only |
| Read-only inventory tooling | **Added** — `python manage.py catalog_inventory` |
| Resolver evaluation (barcode-only) | **6/6 pass** — `evaluate_resolver --seed` / `resolver_eval_manifest.json` |
| Camera/OCR accuracy | **Unchanged** — see `evaluate_scanner` / `HAIR_ADVISOR_SCANNER_V3_ACCURACY_REPORT.md` |
| Production inventory | **Pending** — run on VPS with `CATALOG_INVENTORY_ALLOW_PROD=1` |
| GTIN checksum vs legacy lookup | **Gap** — `lookup_verified_by_barcode` accepts any digit string; **scanner resolver rejects invalid checksum** before catalog lookup |

---

## 1. Authorized read-only production catalog inventory

### Command (SELECT aggregates only; no writes, no HTTP to OBF/UPC)

```bash
cd backend
export CATALOG_INVENTORY_ALLOW_PROD=1   # required when DATABASE is PostgreSQL production
python manage.py catalog_inventory --pretty \
  --json-out hair_advisor/evaluation/reports/catalog_inventory_prod.json
```

**VPS (illustrative):**

```bash
sudo -u mysaloon bash -lc 'cd /var/www/mysaloon/backend && \
  CATALOG_INVENTORY_ALLOW_PROD=1 ./venv/bin/python manage.py catalog_inventory --pretty \
  --json-out /tmp/catalog_inventory_$(date +%Y%m%d).json'
```

Implementation: `hair_advisor/services/catalog_inventory.py`, `management/commands/catalog_inventory.py`.

### Local smoke (this session)

| Signal | Value |
|--------|-------|
| DB | SQLite after `migrate`, no seed |
| `care_product.total` | 0 |
| `care_product.verified_published` | 0 |
| Artifact | `backend/hair_advisor/evaluation/reports/catalog_inventory_local.json` |

---

## 2. Metric definitions (production runbook)

When `catalog_inventory` runs against production, capture:

| Metric | Meaning |
|--------|---------|
| `verified_published` | `CareProduct` with `is_published` + `is_verified` |
| `verified_published_with_barcode` | Verified published with non-empty `barcode` |
| `verified_published_with_ingredients` | Verified published with `ingredients_text` or JSON `ingredients` |
| `barcode_coverage_pct_verified_published` | Barcode ÷ verified published |
| `ingredient_coverage_pct_verified_published` | Ingredients ÷ verified published |
| `published_missing_barcode` | Published SKUs scan-unfriendly |
| `verified_stale_updated_over_180d` | Verified published not touched in 6+ months |
| `hair_product.verified` | `HairProduct.data_quality_status=verified` |
| `duplicate_verified_barcode_values` | Multiple verified `HairProduct` rows sharing same barcode |
| `verified_care_with_nonverified_hair_row` | Integrity drift between Care + Hair rows |

**Duplicate policy:** `CareProduct.barcode` is **unique** at DB level; `ProductBarcode` has global unique constraint per barcode value.

---

## 3. Aggregation worker & ingestion audit (infrastructure alignment)

| Component | Behavior | Policy |
|-----------|----------|--------|
| `run_aggregation_worker` / `process_aggregation_jobs` | Polls `ProductAggregationJob`, calls `aggregate_submission` | **No catalog writes** — creates/updates `ProductCandidate`, alerts on conflict |
| `tasks.defer_aggregate_submission` | Post-commit job enqueue | `HAIR_ADVISOR_SYNC_AGGREGATION` for dev-only sync |
| `aggregation.aggregate_submission` | Dedup fingerprint, stages A–C matching, INCI consensus | Conflicts → `ProductConflict` + `ProductVerificationAlert` |
| `publishing.publish_candidate` | Admin-only | Sets `CareProduct.is_verified=True`, `HairProduct` verified, `ProductFormula` verified; invalidates barcode cache |
| `product_recognition.lookup_by_barcode` | Scan API entry | Delegates to `resolve_product_by_barcode` — **no HairProduct upsert from external** |
| `AdminProductUpsertView` | Parvarish / Content Studio adjacent catalog API | Manual admin save; may **update** existing row by barcode — **never auto-called from scan resolver** |
| `AdminProductLookupView` | Admin form prefill | Returns `local` **or** `external` separately — operator must save |
| `lookup_external_product` | OBF v2 + UPCitemdb trial | Used for hints / admin preview only in verification paths |

**Worker ops:** systemd unit should run `manage.py run_aggregation_worker` (poll 10s, batch 25). Failed jobs retry up to **5** attempts (`tasks.MAX_ATTEMPTS`).

---

## 4. External providers — licensing, attribution, provenance

| Provider | Endpoint | License / terms | MySaloon use |
|----------|----------|-----------------|--------------|
| **Open Beauty Facts** | `https://world.openbeautyfacts.org/api/v2/product/{barcode}` | [ODbL](https://opendatacommons.org/licenses/odbl/) (community DB) | Hint + admin prefill; **User-Agent:** `MyBarber-MorphAI/1.0`; attribute OBF if product data shown to users |
| **UPCitemdb** | `https://api.upcitemdb.com/prod/trial/lookup` | Trial API; commercial/key plan for production volume | Hint only; **not** authoritative INCI |
| **Internal verified catalog** | PostgreSQL `CareProduct` / `HairProduct` | Owner-curated + admin-approved submissions | Only tier with `found=True` on scan |

**Provenance fields:** `ProductSource`, `ProductFormula.source`, `CareProduct.created_by`, `HairProduct.verified_at` / `verified_by` after publish.

**Policy (code-enforced):** `OpenBeautyFactsProvider` / `UpcItemDbProvider` set `found=False`; `VerifiedCatalogProvider` is sole `found=True` + `tier=verified` source in `product_providers/chain.py`.

---

## 5. Product import & correction workflow (reviewed)

### A. Admin direct catalog (`apps/admin` — Parvarish)

1. `GET /api/v1/admin/parvarish/products/lookup/?barcode=` → `local` or `external` (**no auto-save**).
2. Operator edits form; `POST/PATCH /api/v1/admin/parvarish/products/` via `upsertAdminProduct` / `createAdminCareProduct` / `patchAdminCareProduct`.
3. Set `is_verified=1`, complete `ingredients` / `ingredients_text`, valid **GTIN check digit** (required for mobile/web scanner resolver).
4. Optional AI assist: `admin/products/ai-fill/`, `ai-cover/` — outputs are **draft** until admin saves.

### B. Crowd submission → verification studio

Per `docs/PRODUCT_SUBMISSION_FLOW.md` + `verification_admin_views.py`:

1. User scan → unknown → `POST /hair-advisor/submissions/`.
2. Aggregation → `ProductCandidate` (`GET /admin/product-verification/candidates/`).
3. Approve → `publish_candidate` → verified `CareProduct` + `HairProduct`.
4. Reject / merge / split / link-existing endpoints for corrections.

### C. Corrections (verified rows)

| Action | API | Notes |
|--------|-----|-------|
| Fix INCI / metadata | `patchAdminCareProduct` | Does not auto-pull from OBF on scan |
| Merge duplicates | `AdminProductCandidateMergeView` | Before publish |
| Link to existing SKU | `AdminProductCandidateLinkExistingView` | Prefer when barcode already in DB |
| Dashboard queue | `AdminProductVerificationDashboardView` | `pending_candidates`, `conflicts_open` |

**Coordination with Hair Advisor Admin Studio:** reuse `AdminCareProduct` / `AdminProductLookup` types in `apps/admin/src/lib/admin-api.ts`; verification routes under `/admin/product-verification/*` and `/admin/parvarish/*`. Content Studio does **not** own barcode publish — catalog writes stay on Parvarish + product-verification APIs.

---

## 6. External hints cannot overwrite verified records

| Layer | Evidence |
|-------|----------|
| Resolver chain | Stops at first `found=True` + `tier=verified` (`chain.py`) |
| External providers | `found=False` always (`external.py`) |
| `verified_catalog` | On miss, optional `external_hint` in dict — **not** merged into DB |
| `lookup_by_barcode` | Returns `found=False` + hint; no `CareProduct.save()` |
| Tests | `test_verified_wins_over_external_hint`, `test_product_verification`, resolver manifest `resolver-verified-wins-over-hint` |

Admin **may** manually copy hint fields into a form — that is intentional human publish, not scanner auto-overwrite.

---

## 7. Real-product evaluation dataset (legitimate sources)

| Asset | Purpose |
|-------|---------|
| `hair_advisor/evaluation/fixtures/real_products_public_reference.template.json` | Per-SKU provenance (`provenance_url`, no invented INCI) |
| `hair_advisor/evaluation/DATASET_COLLECTION.md` | Photo collection rules (~50 SKUs × 3–5 images) |
| `real_images_manifest.template.json` | Camera/OCR ground truth (separate from resolver) |
| `resolver_eval_manifest.json` | **Barcode-only** resolver scenarios (synthetic QA GTINs) |

**Rules:** Barcode from physical label; INCI only from label or licensed source; OBF/UPC for **hints and eval smoke** only — no bulk production import.

---

## 8. Resolver vs camera accuracy (separate measurement)

| Tool | Measures | This session |
|------|----------|----------------|
| `manage.py evaluate_resolver` | `resolve_product_by_barcode` | **6/6 PASS** (mocks external except optional live row) |
| `manage.py evaluate_scanner` | OCR fixtures + barcode strings + optional images | Offline manifest; **not re-run** here |
| Physical device | Decode + network | **Not run** — template `docs/HAIR_ADVISOR_SCANNER_REAL_DEVICE_QA.md` |

**Resolver results:**

```
resolver-invalid-checksum       PASS
resolver-unknown-valid-ean    PASS (external not asserted in CI)
resolver-verified-fixture       PASS
resolver-unverified-not-served  PASS
resolver-provider-outage        PASS
resolver-verified-wins-over-hint PASS
```

---

## 9. Scenario matrix (automated)

| Scenario | Coverage |
|----------|----------|
| Known verified product | `test_verified_barcode_found`, resolver manifest |
| Unknown valid GTIN | `test_unverified_published_not_served`, `resolver-unknown-valid-ean` |
| Conflicting external vs verified | `test_verified_wins_over_external_hint` |
| Malformed / bad checksum | `test_malformed_barcode_rejected`, `resolver-invalid-checksum` |
| Provider outage | `test_provider_outage_unknown_without_hint` |

---

## 10. Data quality finding — GTIN checksum

Scanner path:

`resolve_product_by_barcode` → `normalize_barcode` → **`isValid: false` rejects lookup** (no DB query).

Legacy path:

`lookup_verified_by_barcode` strips digits only — **no checksum gate**.

**Impact:** Verified `CareProduct` rows with invalid GTIN may appear in admin/catalog lists but **fail in Smart Scanner**. Production inventory should add a **`invalid_gtin_on_verified_published`** audit (future SQL/report column); interim: run checksum validation before admin publish.

QA fixture note: several historical tests use `4006381333932` (invalid checksum); resolver tests now use valid synthetic EANs (`5901234123464`, etc.).

---

## 11. Android & iOS physical QA sessions (prepared)

Use `docs/HAIR_ADVISOR_SCANNER_REAL_DEVICE_QA.md` plus:

| # | Session focus | Pass criteria |
|---|---------------|---------------|
| 1 | Known verified SKU (owner-supplied, in prod catalog) | Exact match, `catalog_tier=verified`, INCI matches admin |
| 2 | Unknown valid barcode | `product_not_found`, optional hint UI **not** labeled verified |
| 3 | Invalid barcode / damaged label | Client or API rejects; no fake product |
| 4 | Airplane mode during lookup | Error state; no silent false negative |
| 5 | OBF down (airplane after scan) | Verified SKU still resolves from DB |

Attach: device model, OS, build SHA, 3–5 recordings, redacted API log.

---

## 12. Files added/changed (this pass)

| Path | Change |
|------|--------|
| `hair_advisor/services/catalog_inventory.py` | Read-only metrics |
| `management/commands/catalog_inventory.py` | Production guard + JSON export |
| `management/commands/evaluate_resolver.py` | Barcode-only eval runner |
| `evaluation/fixtures/resolver_eval_manifest.json` | Resolver dataset |
| `evaluation/fixtures/real_products_public_reference.template.json` | Provenance template |
| `tests/test_product_resolver.py` | Resolver regression + manifest runner |
| `tests/test_catalog_inventory.py` | Metrics unit test |
| `evaluation/reports/catalog_inventory_local.json` | Local smoke output |

---

## 13. Owner next steps

1. Run `catalog_inventory` on production with `CATALOG_INVENTORY_ALLOW_PROD=1`; paste JSON summary into this doc §2 table.
2. Reject or fix any verified published SKU failing GTIN checksum before marketing scanner accuracy.
3. Populate `real_products_public_reference.json` from physical labels (template only committed).
4. Schedule Android + iOS QA per §11.
5. If UPCitemdb trial limits hit, upgrade API key or disable UPC stage for high-traffic regions (hints degrade gracefully).

**Merge/deploy:** not performed. No production data modified in this session.