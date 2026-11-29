# MySaloon — Hair Advisor Backend & Ingredient Intelligence Report

**Date:** 2026-11-29  
**Branch:** `feat/hair-advisor-backend-intelligence`  
**Isolated worktree:** `C:\Users\PC\Desktop\My_barber_feat_hair_advisor_backend_intelligence`  
**Checkpoint base:** `feat/scanner-hair-advisor-production-quality` @ `5fed1e99`  
**Upstream quality reference:** `docs/MYSALOON_SCANNER_HAIR_ADVISOR_PRODUCTION_QUALITY_REPORT.md` (scanner branch)

**Merge / deploy / paid AI / production DB:** not performed in this pass.

---

## Executive summary

Hair Advisor backend already shipped a broad Django surface (scans, verification, analysis, comparison, aggregation). This pass **audited** that inventory against the ingredient-intelligence brief, **extended** deterministic resolution and analysis versioning, **added** admin intelligence APIs and an evaluation dataset, and **gated** live LLM explain calls behind explicit configuration.

**Frontend:** user/mobile UI unchanged (per scope).  
**Tests:** `python manage.py test hair_advisor` → **59 tests OK** (2 skipped), SQLite, no live Gemini.

---

## 1. Architecture audit (capability matrix)

Legend: **Implemented** | **Partial** | **Missing** | **Unverified**

| Area | Component | Status | Notes |
| --- | --- | --- | --- |
| Models | `HairProduct`, `ProductFormula`, `ProductBarcode`, verification graph | **Implemented** | Migration `0002_product_verification` |
| Models | `Ingredient`, `IngredientEvidence`, `ProductIngredient` | **Implemented** | Curated import via `ingredient_import` |
| Models | `HairScan` state machine, `HairAnalysis` | **Implemented** | Care+ gate on scans/history (scanner PQ fix) |
| Models | `UnknownIngredientOccurrence` | **Implemented** (this pass) | Migration `0005_ingredient_intelligence` |
| Parsing | `normalize_ingredient_list`, `parse_ingredients_text` | **Implemented** | `ingredient_engine` + `ai.services.care_match` |
| Resolution | Canon + aliases + DB + `ingredient_facts` | **Implemented** (extended) | `services/ingredient_resolution.py` |
| Analysis | Deterministic scoring + evidence attach | **Implemented** | `build_deterministic_analysis`, `attach_db_evidence` |
| Analysis | Input fingerprint + schema/algorithm/prompt versions | **Implemented** (this pass) | `constants.py`, `HairAnalysis` fields |
| Analysis | Separate verified vs generated payload flags | **Implemented** (this pass) | `verified_facts`, `generated_explanation` in result JSON |
| AI explain | Gemini JSON schema validation | **Implemented** | `gemini_explain.py`, `validate_explanation_payload` |
| AI explain | Mock / live gate | **Implemented** (this pass) | `HAIR_ADVISOR_EXPLAIN_PROVIDER`, `HAIR_ADVISOR_ALLOW_LIVE_LLM` |
| Comparison | `compare_care_products` conservative | **Implemented** | No fabricated scores; incomplete INCI note |
| Persistence | Analysis on `HairAnalysis`, legacy `IngredientScanEntry` | **Implemented** | Not client-authoritative |
| Admin | Stats, product verification, missing products | **Implemented** | Existing routes under `/admin/...` |
| Admin | Ingredient KB + unknown queue + ops metadata | **Implemented** (this pass) | See Admin API |
| Caching | Analysis fingerprint | **Partial** | Stored for dedup metadata; no cross-user cache layer yet |
| Multilingual INCI display names | DB field + admin PATCH | **Partial** | `multilingual_names` added; content seeding manual |
| Concentration inference | — | **Missing** (by design) | Not inferred from order-only lists |
| PostgreSQL-only integration | — | **Unverified** | Tests run SQLite; staging doc exists on scanner branch |

---

## 2. Ingredient knowledge base

| Capability | Status |
| --- | --- |
| Canonical INCI / normalized keys | **Implemented** — `Ingredient.normalized_name`, `INGREDIENT_ALIASES`, facts canon |
| Aliases / synonyms | **Implemented** — JSON `synonyms`; import from alias map |
| Multilingual names | **Partial** — `multilingual_names` JSON; admin editable |
| Ingredient functions | **Implemented** — `ingredient_functions` + `classify_ingredient` |
| Evidence sources | **Implemented** — `IngredientEvidence`; import tags `internal_curated` |
| Source verification dates | **Partial** — `source_verified_at` + admin `mark_verified` |
| Unknown handling | **Implemented** — resolution marks unknown; `UnknownIngredientOccurrence` queue |
| Duplicate prevention | **Implemented** — unique `raw_token` on unknown queue; product-ingredient unique constraint |
| Data quality status | **Implemented** — `Ingredient.data_quality_status` enum |

Facts are sourced from in-repo `ingredient_facts.py` and alias map — **no invented references** in import path.

---

## 3. Product analysis engine (this pass)

| Capability | Implementation |
| --- | --- |
| Parse + normalize | Existing + resolution pass on every analysis |
| Deterministic ID | `resolve_ingredient_list` per token |
| Structured analysis | Existing deterministic block + `ingredient_resolution` in payload |
| Evidence / uncertainty | `uncertainty.unknown_ingredient_count`, `data_confidence` |
| Versioning | `ANALYSIS_SCHEMA_VERSION` 1.1, `ANALYSIS_ALGORITHM_VERSION` 1.1, `EXPLANATION_PROMPT_VERSION` explain-uz-v1 |
| Input fingerprint | SHA-256 over sorted canon tokens + product/profile ids |
| Provider failures | Explain falls back to deterministic; OCR paths unchanged |
| No concentration claims | Unchanged — scoring uses order-agnostic rules only |

---

## 4. Persistent backend results

- Authoritative analysis: `HairAnalysis.result` JSON (includes resolution, fingerprint, tier, disclaimers).
- Comparisons: `ProductComparison` model (existing).
- User history: `HairScan` / `HistoryView` (existing).
- Unknown tokens: durable aggregates in `UnknownIngredientOccurrence`.
- Permissions: customer APIs require auth + Care+; admin APIs require `IsAdmin` + `AuditLog` on ingredient mutations.

---

## 5. Product comparison

**Status:** **Implemented** — uses real `CareProduct` ingredients only; empty lists set `data_quality_note` and do not invent scores.

---

## 6. AI integration

| Item | Status |
| --- | --- |
| Reuse Gemini stack | **Implemented** |
| Structured JSON schema | **Implemented** |
| Usage tracking | **Implemented** — `record_ai_generation(kind=hair_advisor_explain)` |
| Prompt versioning | **Implemented** — stored on analysis + `ai_operation` block |
| Live call gate | **Implemented** — default **no live LLM** unless `HAIR_ADVISOR_ALLOW_LIVE_LLM=true` |
| Mock provider | **Implemented** — `HAIR_ADVISOR_EXPLAIN_PROVIDER=mock` |

Paid requests were **not** executed during this pass.

---

## 7. Admin API (new / extended)

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/hair-advisor/ingredients/` | Search/list ingredient KB |
| GET/PATCH | `/admin/hair-advisor/ingredients/<id>/` | Detail; update synonyms, multilingual, quality |
| GET/POST | `/admin/hair-advisor/unknown-ingredients/` | Unknown queue; link token → ingredient |
| GET | `/admin/hair-advisor/operations/` | Failed scan metadata, analysis fingerprints, AI usage rows (no full user result bodies) |

Existing: `/admin/hair-advisor/stats/`, product verification, missing products.

---

## 8. Evaluation

- Dataset: `backend/hair_advisor/evaluation/ingredient_intel/dataset.json`
  - 2 **documented_real** INCI patterns (generic, non-trademark)
  - 3 **synthetic_edge** cases (empty list, fake token, Water alias)
- Runner: `evaluate_ingredient_intel` management command / `runner.run_evaluation()`
- **Measured result (SQLite test DB, facts synced):** **5/5 cases passed** (`test_ingredient_intel_eval`)

---

## 9. Testing evidence

```
python manage.py test hair_advisor
→ Ran 59 tests in ~45s — OK (skipped=2)
```

Includes: resolution, admin permission classes, explanation mock/live gates, existing scan/API/verification suite.

Care+ gates and scanner modules untouched except shared analysis pipeline fields.

---

## Database schema changes (`0005_ingredient_intelligence`)

- `Ingredient`: `multilingual_names`, `data_quality_status`, `source_verified_at`
- `HairAnalysis`: `prompt_version`, `input_fingerprint`
- **New** `UnknownIngredientOccurrence`

---

## API contract notes (customer)

`HairAnalysisSerializer` now exposes `prompt_version` and `input_fingerprint` (read-only).  
Analysis `result` includes `ingredient_resolution`, `uncertainty`, `verified_facts`, `generated_explanation`, `ai_operation`.

---

## Remaining gaps (honest)

| Gap | Priority |
| --- | --- |
| Admin UI screens for new ingredient/unknown/ops endpoints | Medium |
| Populate `multilingual_names` from curated sources | Medium |
| Cross-scan analysis cache keyed by fingerprint | Low |
| PostgreSQL-specific integration test job | Medium |
| Broader real-product INCI evaluation set (50+ labels) | High for release |
| Re-enable production Gemini explain via env documentation | Ops |

---

## Git

| Item | Value |
| --- | --- |
| Worktree | `My_barber_feat_hair_advisor_backend_intelligence` |
| Branch | `feat/hair-advisor-backend-intelligence` |
| Parent checkpoint | `5fed1e99` (`feat/scanner-hair-advisor-production-quality`) |

**Commit:** `ea0c14d4` — `feat(hair-advisor): ingredient intelligence backend and admin APIs`  
Push to `origin/feat/hair-advisor-backend-intelligence` (no `main` merge).