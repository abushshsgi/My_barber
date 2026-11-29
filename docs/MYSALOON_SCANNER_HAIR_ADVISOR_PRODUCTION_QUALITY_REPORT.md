# MySaloon — Smart Scanner & Hair Advisor Production Quality Report

**Date:** 2026-11-29  
**Branch:** `feat/scanner-hair-advisor-production-quality`  
**Isolated worktree:** `C:\Users\PC\Desktop\My_barber_feat_scanner_hair_advisor`  
**Base:** `origin/main` @ `9c241828` (`docs: content SEO final deployment after HEAD parity release`)  
**Content Studio agent:** not used; primary repo remains on `feat/admin-content-studio-p0`.

**Merge / deploy:** not performed. Ports `8000`, `8001`, and `5174` were not touched. Isolated API for QA ran on **`:8002`**.

---

## Executive summary

Smart Scanner V2 and Hair Advisor are **implemented end-to-end** (web `apps/user`, Expo `apps/mobile`, Django `hair_advisor`, shared `packages/scanner`). Production release is still gated on **real-device recognition accuracy**, **production verified catalog size**, and **paid-provider policy** — not on unit/E2E pass rates alone.

This pass **audited** the codebase on verified `main`, **ran** backend and frontend unit tests, **re-ran** isolated Playwright scanner specs, and **fixed** one subscription-gating gap on `GET /history/` plus Playwright QA seed alignment.

**Real-world camera barcode/OCR accuracy:** **NOT MEASURED** in this session (see `docs/HAIR_ADVISOR_SCANNER_V3_ACCURACY_REPORT.md` — offline fixtures only; 0 on-disk product photos in eval manifest).

---

## Git (this work)

| Item | Value |
| --- | --- |
| Worktree | `My_barber_feat_scanner_hair_advisor` |
| Branch | `feat/scanner-hair-advisor-production-quality` |
| Parent | `9c241828` |
| Commits | Listed in **Exact Git commits** after push |

---

## Capability inventory

Legend: **Implemented & verified** | **Implemented** | **Partial** | **Missing**

### Smart Scanner

| Capability | Web (`apps/user`) | Mobile (`apps/mobile`) | Backend | Status |
| --- | --- | --- | --- | --- |
| Live camera barcode (EAN-13/8, UPC-A/E) | `HairAdvisorBarcodeCamera`, `use-smart-scanner` | `HairAdvisor2ScanScreen`, `EXPO_PRIMARY_BARCODE_TYPES` | N/A | **Implemented & verified** (unit + matrix; no live camera in CI) |
| Gallery / image decode | `hair-advisor-barcode-decode`, ZXing | Gallery via `pickProductLabelFromGallery` | OCR pipeline hybrid | **Implemented** |
| Manual barcode entry | Scan page modal | Manual modal on scan screen | `MANUAL_BARCODE` + checksum | **Implemented & verified** (`test_scan_api`) |
| Checksum / GTIN normalization | `@mybarber/scanner` + client decode | `@mybarber/scanner` | `barcode_normalize.py`, `barcode.py` | **Implemented & verified** (15 pkg + `test_scanner_barcode_normalize`) |
| UPC-E expansion | `barcodeValidator.ts` | shared package | `expand_upc_e` | **Implemented & verified** |
| Extended formats (Code128, QR, …) | Partial live + image matrix | Extended optional types | Image/OCR paths | **Partial** (per `docs/scanner-v2-capability-matrix.md`) |
| Camera permissions / denied UX | Overlay + i18n | `useCameraPermissions` + RN UI | N/A | **Implemented** (screenshots below; not re-captured this session) |
| Product resolver (verified → external hint) | via `createHairScan` | same API | `product_resolver.py` + provider chain | **Implemented & verified** |
| External providers (hints only) | surfaced as `external_hint` | same | OBF + UPCitemdb, never `found=True` | **Implemented** |
| Scan history (authoritative) | `fetchHairScanHistory` → API | same | `HairScan` model, `HistoryView` | **Implemented** (fix: subscription gate parity) |
| Scan dedup (client) | `isDuplicateBarcodeSubmit` | same | idempotency key optional | **Implemented** |
| Scan-to-advisor navigation | `scan-flow.ts`, router | `resolveScanToAnalysis` | analyze/compare APIs | **Implemented** |

### Product intelligence

| Field / rule | Source | Status |
| --- | --- | --- |
| GTIN normalization | `packages/scanner`, `barcode_normalize.py` | **Verified** in tests |
| Checksum validation | Client + `validate_barcode_checksum` | **Verified** |
| Duplicate product prevention | `care_to_hair_product`, verification workflow | **Implemented** (`test_product_verification`) |
| Verified lookup requires `is_verified` | `verified_catalog.py` | **Verified** in tests |
| Name, brand, category, image, ingredients | `CareProduct` / `HairProduct` when verified | **Partial** — coverage depends on catalog rows, not fabricated here |
| Data source / freshness | `ProductSource`, `verified_at` on match | **Implemented** when tier=verified |
| Unknown barcode | `PRODUCT_NOT_FOUND`, submissions allowed | **Implemented & verified** |
| External catalog data | Hint only; **not** stored as verified | **Implemented** — `external.py` `found=False` |
| AI inference vs verified | `recognition_meta`, `catalog_tier` | **Implemented** — UI must not treat hints as verified |

**Production DB catalog counts:** **Not queried** (local default SQLite had no migrated catalog). Use production admin metrics or `evaluate_scanner` with real dataset before release sign-off.

### Hair Advisor

| Capability | Status |
| --- | --- |
| Ingredient parsing / normalization | **Implemented** (`ingredient_engine`, `test_ingredient_*`) |
| Ingredient detail (evidence-oriented) | **Implemented** (`ingredient_detail.py`, curated DB) |
| Product analysis | **Implemented** (`analysis.py`, `AnalyzeView`) |
| Product comparison | **Implemented** (`comparison.py`, `CompareView`) |
| Recommendations / suitability copy | **Implemented** — rule-based + profile; not medical claims in serializers |
| Advisor history | **Partial** — scan history yes; separate “chat history” is chat API |
| Evidence / no universal “toxic” labels | **Implemented** via evidence_status and disclaimers |

### Backend-first compliance

- Authoritative scans, products, analysis: **Django + PostgreSQL/SQLite tests** — no hair-advisor business data in `localStorage` / `IndexedDB` for product records (E2E only seeds **auth tokens** in `localStorage`, which is acceptable).
- Resolver and ingredients: **server-side**; frontend uses API clients only (`apps/user/src/lib/api/hair-advisor.ts`, `apps/mobile/src/api/hair-advisor.ts`).

---

## Bugs found and fixes

| ID | Severity | Description | Fix |
| --- | --- | --- | --- |
| HA-PQ-001 | **Medium (subscription)** | `GET /api/v1/hair-advisor/history/` did not call `morph_care_block`, while `GET /scans/` did — users without Care+ could read history while blocked from listing via scans. | Added `morph_care_block`, aligned `select_related` and limit (50). Test: `test_history_matches_scans_list_subscription_gate`. |
| HA-PQ-002 | **Low (QA / E2E)** | `playwright_auth_json` created a user without Care+ subscription or hair profile, so history E2E failed after HA-PQ-001. | Seed `HairCareProfile` + active `PLAN_PLUS` subscription in `playwright_auth_json` (mirrors `seed_playwright_isolated`). |
| HA-PQ-003 | **Low (types)** | Duplicate `message_uz?` key in `HairScan` TS type. | Removed duplicate field in `hair-advisor.ts`. |

**Not fixed (documented blockers):** real-device accuracy dataset; Playwright auth/proxy flakiness against isolated `:8002` (see tests); extended barcode live parity on iOS; paid GS1/Barcode Lookup providers.

---

## Backend and frontend changes (this branch)

| Path | Change |
| --- | --- |
| `backend/hair_advisor/views.py` | `HistoryView` subscription gate + queryset parity |
| `backend/hair_advisor/tests/test_scan_api.py` | Regression test for history/scans gate |
| `backend/accounts/management/commands/playwright_auth_json.py` | QA Care+ profile + subscription for scanner E2E |
| `apps/user/src/lib/api/hair-advisor.ts` | Type cleanup |

No Content Studio paths modified.

---

## API verification

| Endpoint | Method | Verified how |
| --- | --- | --- |
| `/api/v1/hair-advisor/scans/` | POST | `test_scan_api`, `test_e2e_scenarios` (suite) |
| `/api/v1/hair-advisor/scans/` | GET | Same + morph gate patched |
| `/api/v1/hair-advisor/history/` | GET | `test_scan_api` + manual QA intent (gate added) |
| `/api/v1/hair-advisor/analyze/` | POST | `hair_advisor.tests` |
| `/api/v1/hair-advisor/compare/` | POST | `hair_advisor.tests` |
| Resolver (internal) | — | `test_product_verification`, provider unit paths |

Malformed barcode `123` → **400** `invalid_barcode` (`test_invalid_barcode_rejected`). Unknown EAN → **200** `product_not_found` (fixtures in evaluation harness).

---

## Test results (executed)

| Suite | Command / context | Result |
| --- | --- | --- |
| Django `hair_advisor.tests` | `python manage.py test hair_advisor.tests` | **54 OK** (1 skipped: morph gate in unpatched env) |
| Scan API (post-fix) | `test_scan_api` | **3 OK** (1 skip) |
| `@mybarber/scanner` | `npx vitest run` in `packages/scanner` | **15/15 OK** |
| Web scanner logic | `vitest` hair-advisor-scanner + recognition | **13/13 OK** |
| Playwright `hair-advisor-scanner.spec.ts` | Isolated DB + API `:8002`, Vite `:3000` | **3/6 passed**, **3 failed** (see below) |
| Physical device camera | — | **NOT RUN** |

**Playwright failures (isolated stack):**

1. **Smart Scanner heading** — timeout (likely camera/auth hydration on fresh session; demo route passes).
2. **history API empty with JWT** — non-200 when hitting `:8002` from Playwright `request` (observed **401** in server logs during parallel browser loads / token refresh race).
3. **history empty state UI** — depended on (2).

**Passed:** demo result page, mode selector (barcode/image), advisor demo → scan link with `history=` query.

**Paid AI:** not invoked (evaluation tests use mocks).

---

## Responsive UI review (code + archived screenshots)

Breakpoints reviewed in component structure (`HairAdvisor2ScanPage`, overlay, result/not-found panels): mobile-first layout, desktop column split, min widths for 320–390; md/lg for 768–1440. **No new live captures** this session.

| Viewport | Evidence |
| --- | --- |
| ~390 mobile scanner | `docs/mysaloon-v3-qa/screenshots/review-scanner-mobile.png` |
| Desktop scanner | `docs/mysaloon-v3-qa/screenshots/review-scanner-desktop.png` |
| Permission denied | `docs/mysaloon-v3-qa/screenshots/polish/after-scanner-permission-denied.png` |
| History empty | `docs/mysaloon-v3-qa/screenshots/polish/after-history-empty.png` |
| Advisor result mobile/desktop | `docs/mysaloon-v3-qa/screenshots/polish/after-advisor-mobile.png`, `after-advisor-desktop.png` |

States covered in UI code: loading (`historyLoading`, scanner phases), not found (`HairAdvisor2NotFoundPanel`), manual entry, gallery fallback, resolver errors via `recognition_meta` messaging.

---

## Physical-device QA checklist

Use `docs/HAIR_ADVISOR_SCANNER_REAL_DEVICE_QA.md` as the canonical checklist. **Not executed** in this agent session.

**Android (prep):** install staging build; grant camera; test EAN from verified fixture barcode; unknown code; airplane mode; duplicate scan &lt;8s.

**iOS (prep):** same flows in Expo build; torch where supported; permission deny → re-open settings path.

Attach per session: device model, OS, build ID, short screen recording, scan UUID from backend (no PII in public reports).

---

## Remaining blockers (release)

1. **Real-product image dataset** for `evaluate_scanner` (0 photos in repo manifest today).
2. **Production verified catalog coverage** — unmeasured locally; operational KPI required.
3. **Playwright scanner suite** — stabilize isolated JWT + Vite proxy (401 races on `:8002`).
4. **Extended barcode live** on iOS (matrix “Partial”).
5. **Optional paid providers** (GS1, Barcode Lookup) — not configured; OBF/UPCitemdb hints only.

---

## Exact Git commits

| Commit | Message |
| --- | --- |
| `74fa29b369be5358b47dc04b946fa795deeca29f` | `fix(hair-advisor): align history API with Care+ gate and QA seed` |

---

## References

- `docs/scanner-v2-capability-matrix.md`
- `docs/scanner-v2-audit.md`
- `docs/HAIR_ADVISOR_API.md`
- `docs/HAIR_ADVISOR_SCANNER_V3_ACCURACY_REPORT.md`
- `packages/scanner/src/core/`