# Hair Advisor Scanner V3 — Accuracy Report

_Generated: 2026-12-01 12:44 UTC_

## Executive summary

**Evaluation class: `SYNTHETIC_FIXTURE_ONLY` (not real-camera accuracy).**
**Real-world camera accuracy: NOT MEASURED.**
No verified on-disk product photograph samples were present in the evaluation manifest.
Figures below reflect **offline OCR/barcode fixtures only** — not production recognition accuracy.

## Test environment

- Dataset: `hair_advisor\evaluation\fixtures\offline_manifest.json`
- Scope: offline_ocr_and_barcode_fixtures
- Total manifest rows: 34
- OCR/barcode fixtures: 34
- Real image files on disk: 0
- Target collection goal: 50 products × 3–5 images (150–250) — **not yet collected in repo**

## Ground-truth verification

- Offline fixtures: `annotation_source=qa_synthetic_fixture` unless otherwise noted.
- Independent human verification required before treating metrics as release evidence.

## Accuracy metrics (explicit denominators)

| Metric | Value | Denominator / notes |
|--------|-------|---------------------|
| False Match Rate | NOT MEASURED | incorrect auto IDs / auto decisions (0) |
| False Not Found Rate | 0.00% | catalog-present samples (30) |
| Exact auto accuracy | 0.00% | evaluated=34 |
| Recall@1 | 100.00% | catalog-present |
| Recall@3 | 100.00% | catalog-present |
| Recall@5 | 100.00% | catalog-present |
| Ambiguous rate | 2.94% | evaluated |
| Insufficient image rate | 2.94% | evaluated |
| Service failure rate | 2.94% | evaluated |
| AI fallback (fixture) | 94.12% | OCR fixtures use mocked Gemini payload |
| AI cost | NOT MEASURED | no billed live AI calls in default offline mode |

## Latency (recognition engine only)

- Median: 2.0 ms
- P95: 6.05 ms
- Max: 4281 ms

## Quality gates

**Gates: PASSED** (for this dataset only).
- All configured quality gates PASSED for this labeled dataset.

## False match details

_No automatic false matches in this run._

## False not-found (catalog present)

_None in this run._

## Per-sample outcomes

- `ocr-clear-repair-exact` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-clear-ambiguous-variant` F_same_brand_variants → ambiguous pred=None gt=1 3ms
- `ocr-insufficient-label` J_blurry_image → insufficient_image_quality pred=None gt=None 0ms
- `ocr-invalid-ai-id` R_ai_invalid_product_id → exact_match pred=None gt=1 4ms
- `ocr-catalog-absent` P_product_absent_from_catalog → not_found pred=None gt=None 8ms
- `barcode-invalid-checksum` B_barcode_not_in_db → invalid_barcode pred=None gt=None 0ms
- `barcode-unknown-ean13` B_barcode_not_in_db → not_found pred=None gt=None 4281ms
- `ocr-ru-brand-normalization` M_russian_label → exact_match pred=None gt=1 5ms
- `ocr-cat-gate-001` E_similar_names → exact_match pred=None gt=1 3ms
- `ocr-cat-gate-002` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-003` E_similar_names → exact_match pred=None gt=1 4ms
- `ocr-cat-gate-004` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-005` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-006` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-007` E_similar_names → exact_match pred=None gt=1 1ms
- `ocr-cat-gate-008` E_similar_names → exact_match pred=None gt=1 1ms
- `ocr-cat-gate-009` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-010` E_similar_names → exact_match pred=None gt=1 4ms
- `ocr-cat-gate-011` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-012` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-013` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-014` E_similar_names → exact_match pred=None gt=1 1ms
- `ocr-cat-gate-015` E_similar_names → exact_match pred=None gt=1 1ms
- `ocr-cat-gate-016` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-017` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-018` E_similar_names → exact_match pred=None gt=1 1ms
- `ocr-cat-gate-019` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-020` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-021` E_similar_names → exact_match pred=None gt=1 2ms
- `ocr-cat-gate-022` E_similar_names → exact_match pred=None gt=1 1ms
- `ocr-cat-gate-023` E_similar_names → exact_match pred=None gt=2 2ms
- `ocr-cat-gate-024` E_similar_names → exact_match pred=None gt=2 2ms
- `ocr-cat-gate-025` E_similar_names → exact_match pred=None gt=2 2ms
- `ocr-cat-gate-026` E_similar_names → exact_match pred=None gt=2 2ms

## Deployment recommendation

Do **not** treat unit/E2E pass rates as recognition accuracy.
Collect the real-product image dataset, re-run `evaluate_scanner`, then reassess gates.
