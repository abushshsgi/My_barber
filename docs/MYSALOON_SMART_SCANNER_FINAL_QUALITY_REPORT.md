# MySaloon — Smart Scanner Final Quality Report

**Date:** 2026-11-29  
**Branch:** `feat/scanner-hair-advisor-production-quality`  
**Worktree:** `C:\Users\PC\Desktop\My_barber_feat_scanner_hair_advisor`  
**Continues from:** `5fed1e99` (`docs: record commit hash in scanner hair advisor PQ report`)  
**Scope:** Smart Scanner product resolution & device readiness (Scanner only). Hair Advisor analysis APIs audited for contract parity; no Content Studio changes.

**Deploy / prod:** Not performed. Ports **8000**, **8001**, **8002** left untouched. Isolated QA stack: API **`:8003`**, Vite **`:3000`**, DB `backend/qa_scanner_e2e.sqlite3`. No paid AI calls.

---

## Executive summary

| Area | Result |
| --- | --- |
| Playwright `hair-advisor-scanner.spec.ts` | **6/6 passed** (real JWT, isolated `:8003`) |
| Prior failures (heading timeout, history **401**, empty UI) | **Fixed** — aligned HTTP login + Vite `DEV_API_TARGET` + dedicated DB; serial suite |
| GTIN / checksum / duplicates | **Verified** in `@mybarber/scanner`, Django `barcode_normalize`, `test_product_verification` |
| Production catalog coverage | **Not measured** (no production DB access in this pass) |
| Isolated E2E DB catalog | **0** verified `CareProduct` rows (empty seeded DB — factual) |
| Offline eval catalog (test harness) | **4** catalog-present fixture rows when `hair_advisor.tests` runs with eval seed |
| External provider overwrite | **Blocked by design** — `found=False`, `external_hint` only (`external.py`, `product_resolver.py`) |
| Physical camera accuracy | **NOT MEASURED** (no device session) |
| Web ↔ Expo API | **Mostly aligned**; web exposes `confirmHairScanProduct` wrapper; mobile uses same REST paths for scan/history/analyze |

---

## Root cause: three Playwright failures (evidence)

| # | Symptom | Cause | Fix |
| --- | --- | --- | --- |
| 1 | `Smart Scanner` heading timeout | Flaky cold Vite boot + ambiguous heading query | `heading` level **1**; demo test `waitUntil: load`, 30s timeout; isolated API contract |
| 2 | `GET …/history/` non-200 (**401** observed) | JWT from `playwright_auth_json` targeted `qa_verify_8001.sqlite3` while Playwright `request` hit **`:8002`/`:8001`** mismatched servers/DBs | Default **`http://127.0.0.1:8003`** + `qa_scanner_e2e.sqlite3`; **HTTP login first**; `global-setup` migrate/seed |
| 3 | History empty UI failure | Downstream of (2) — UI showed unauthorized/load error | Same JWT/proxy fix; Care+ user seeded via `playwright_auth_json` |

---

## Test results (executed this pass)

| Suite | Command / context | Outcome |
| --- | --- | --- |
| Playwright scanner | `PLAYWRIGHT_API_URL=http://127.0.0.1:8003` · `npx playwright test e2e/hair-advisor-scanner.spec.ts` | **6 passed** (~55s) |
| Django `hair_advisor.tests` | `MYSALOON_FORCE_SQLITE_TESTS=1` · `manage.py test hair_advisor.tests` | **54 OK** (2 skipped) |
| `@mybarber/scanner` | `npx vitest run` in `packages/scanner` | **15/15** |
| Web scanner logic | `hair-advisor-scanner-logic` + `hair-advisor-barcode-decode` | **13/13** |
| Physical Android / iOS | — | **NOT RUN** |

### Playwright scenario outcomes

| # | Scenario | Result |
| --- | --- | --- |
| 1 | Demo result UI (no login) | **PASS** |
| 2 | Authenticated scanner chrome (`h1` Smart Scanner) | **PASS** |
| 3 | Barcode + Image mode chips | **PASS** |
| 4 | `GET /api/v1/hair-advisor/history/` → **200**, `count=0` | **PASS** |
| 5 | History empty state (real session) | **PASS** |
| 6 | Demo → scan link with `history=` | **PASS** |

---

## Screenshots (this pass)

| File | State |
| --- | --- |
| `docs/mysaloon-v3-qa/screenshots/scanner-pq/scanner-chrome-isolated-jwt.png` | Authenticated scan page (390×844), `:8003` JWT |
| `docs/mysaloon-v3-qa/screenshots/scanner-pq/history-empty-isolated-jwt.png` | History modal empty |

Archived polish assets (prior passes): `docs/mysaloon-v3-qa/screenshots/polish/`, `review-scanner-mobile.png`.

---

## Product database coverage (no fabrication)

| Source | `CareProduct` verified + published | Notes |
| --- | ---: | --- |
| **Production PostgreSQL** | **Not queried** | Requires ops/admin metrics — not available in isolated agent session |
| **Isolated `qa_scanner_e2e.sqlite3`** | **0** | Fresh migrate; scans **0** |
| **Offline eval seed** (in-memory test run) | **4** fixture slugs `eval-clear-*` | Created only inside `hair_advisor.tests` evaluation runner |

Do not cite catalog size numbers from marketing copy; use admin counts or `evaluate_scanner` on staging with real data.

---

## GTIN, checksum, formats, duplicates (audit)

| Layer | Implementation | Verified by |
| --- | --- | --- |
| Client | `packages/scanner` (`barcodeNormalizer`, UPC-E) | 15 vitest cases |
| Client decode | `hair-advisor-barcode-decode` | vitest |
| API | `validate_barcode_checksum`, `barcode_normalize.py` | `test_scanner_barcode_normalize`, `test_scan_api` invalid `123` → **400** |
| Dedup (client) | `isDuplicateBarcodeSubmit` 8s window | `hair-advisor-scanner-logic.test.ts` |
| Dedup (server) | optional `idempotency_key` on scan POST | `views.py` |
| Duplicate products | `care_to_hair_product`, verification workflow | `test_product_verification` |
| Extended formats (Code128, QR live) | Partial per `docs/scanner-v2-capability-matrix.md` | Not CI-covered on device |

---

## External hints vs verified records

- `ProductLookupResult.found=False` for OBF / UPCitemdb (`backend/hair_advisor/services/scanner/product_providers/external.py`).
- Resolver chain documents: external never auto-verified (`product_resolver.py`).
- `lookup_verified_by_barcode` requires `is_published` **and** `is_verified=True` (`test_verified_lookup_requires_is_verified`).
- Publishing / correction workflows: `ProductSubmission`, `ProductCandidate`, `publish_candidate`, admin verification — **implemented**, exercised in `test_product_verification` (not new UI in this pass).

---

## Edge behaviors (code + tests)

| Case | Behavior | Evidence |
| --- | --- | --- |
| Unknown barcode | `product_not_found`, submission allowed | `test_scan_api`, evaluation fixtures |
| Incomplete ingredient list | `ingredients_required` / confirm flow | scan serializers + `confirmHairScanIngredients` |
| Provider timeout / 503 | recognition meta + client error strings | hybrid recognition tests, scanner logic status keys |
| Offline / airplane | Client error; scanner resumes | `hair-advisor-scanner-logic`, manual checklist |
| History without Care+ | **403** via `morph_care_block` on `GET /history/` (parity with scans list) | `test_history_matches_scans_list_subscription_gate` |

---

## History, ownership, Care+ permissions

- `HairScan.user` scoped queries on list/history (`views.py`).
- `GET /history/` and `GET /scans/` both gate on Care+ (`morph_care_block`) after commit `74fa29b3`.
- Playwright user `+998900000199` receives active `PLAN_PLUS` in isolated seed.
- **403** without subscription; **401** without Bearer — not conflated in passing E2E (real JWT).

---

## Web vs Expo API compatibility

Shared REST prefix: `/api/v1/hair-advisor/…`

| Endpoint / client fn | Web `apps/user` | Expo `apps/mobile` |
| --- | --- | --- |
| `POST …/scans/` / `createHairScan` | Yes | Yes |
| `GET …/history/` / `fetchHairScanHistory` | Yes | Yes |
| `POST …/analyze/` | Yes | Yes |
| `confirmHairScanIngredients` | Yes | Yes |
| `confirmHairScanProduct` | Yes | **Not exported** in mobile module (pick flow may call API inline — verify on next mobile pass) |
| `compareHairProducts` | Yes | Yes |
| `createProductSubmission` | Yes | Yes |

Types: `HairScan`, `HairScanStatus`, `catalog_tier` aligned between apps (mobile missing duplicate `message_uz` issue fixed on web in prior commit).

---

## Android & iOS barcode test cases (prep — not executed)

Use `docs/HAIR_ADVISOR_SCANNER_REAL_DEVICE_QA.md` plus:

### Android (Expo dev build)

1. **Live EAN-13** — rear camera, known fixture from eval seed on staging DB (not isolated empty DB).
2. **Gallery** — photo of label with barcode; expect decode or OCR path.
3. **Manual entry** — valid checksum EAN; invalid checksum → client/API rejection.
4. **Unknown code** — not-found panel, no fake product card.
5. **Duplicate scan &lt;8s** — no second POST.
6. **Permission deny → grant** — overlay recovery.
7. **Airplane mode** during lookup — error copy, camera restarts.

### iOS (Expo)

Same as Android; add **torch** where `CameraView` supports it; verify **primary barcode types** match `EXPO_PRIMARY_BARCODE_TYPES`.

**Evidence required per session:** model, OS, build ID, scan UUID from API, short screen recording — **not captured in this pass**.

---

## Code changes (this pass)

| Path | Change |
| --- | --- |
| `apps/user/e2e/global-setup.ts` | Migrate/seed isolated DB; optional start API `:8003` |
| `apps/user/e2e/global-teardown.ts` | Stop ephemeral API |
| `apps/user/e2e/helpers/isolated-auth.ts` | HTTP login first; defaults `:8003` / `qa_scanner_e2e.sqlite3` |
| `apps/user/playwright.config.ts` | Global setup; `DEV_API_TARGET` = isolated API |
| `apps/user/e2e/hair-advisor-scanner.spec.ts` | Serial mode, screenshots, heading level 1 |
| `.gitignore` | Ignore scanner QA sqlite + pid file |
| `docs/mysaloon-v3-qa/screenshots/scanner-pq/*.png` | New screenshots |

Prior branch commits retained: `HistoryView` Care+ gate, `playwright_auth_json` Care+ seed (`74fa29b3`).

---

## Shared API contract notes (Hair Advisor backend agent)

Coordinate on unchanged scanner contracts:

- `POST /api/v1/hair-advisor/scans/` — barcode / image / manual body shapes (`HairScanCreateSerializer`).
- `GET /api/v1/hair-advisor/history/` — same serializer list as scans, limit 50, Care+ gate.
- Resolver response: `catalog_tier`, `external_hint` optional, never promotes hint to `found` verified tier without `is_verified` Care row.

---

## Remaining release blockers

1. **Production verified catalog count** — operational measurement required.
2. **Real-product photo dataset** for `evaluate_scanner` (0 on-disk images in manifest).
3. **Physical device** barcode/OCR accuracy — **NOT MEASURED**.
4. **Extended barcode live parity** on iOS (matrix Partial).
5. Optional paid providers (GS1, Barcode Lookup) — not configured.

---

## How to reproduce isolated scanner E2E

```bash
cd apps/user
set PLAYWRIGHT_API_URL=http://127.0.0.1:8003
set PLAYWRIGHT_DATABASE_URL=sqlite:///qa_scanner_e2e.sqlite3
npx playwright test e2e/hair-advisor-scanner.spec.ts
```

Global setup runs `migrate` + `playwright_auth_json`; starts Django on **8003** only if `/health/` is down.

---

## References

- `docs/MYSALOON_SCANNER_HAIR_ADVISOR_PRODUCTION_QUALITY_REPORT.md`
- `docs/scanner-v2-capability-matrix.md`
- `docs/HAIR_ADVISOR_SCANNER_V3_ACCURACY_REPORT.md`
- `docs/HAIR_ADVISOR_SCANNER_REAL_DEVICE_QA.md`
- `docs/HAIR_ADVISOR_API.md`