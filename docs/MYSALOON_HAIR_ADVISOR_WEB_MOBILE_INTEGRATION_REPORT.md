# MySaloon — Hair Advisor Web & Mobile Intelligence Integration Report

**Date:** 2026-11-29  
**Branch:** `feat/hair-advisor-user-mobile-integration`  
**Base checkpoint:** `feat/hair-advisor-backend-intelligence` @ `256ce7a0`  
**Scope:** `apps/user`, `apps/mobile`, `packages/shared` (customer UX only; no production deploy / main merge / paid AI)

---

## Executive summary

Customer Hair Advisor flows on **user web** and **mobile** now consume backend intelligence fields from `HairAnalysis.result` and ingredient detail APIs: resolution tokens, uncertainty, verified vs generated explanation provenance, conservative product comparison, and catalog evidence on ingredient drill-down.

**Data policy:** No analysis, comparison, or ingredient KB data is written to `localStorage` or `AsyncStorage`; state is in-memory / TanStack Query / authenticated API only.

**Locales:** uz / ru / en UI strings for intelligence chrome (`hairAdvisor.intel.*` on web; mobile `hairAdvisor` block + `defaultValue` fallbacks).

---

## Pre-integration audit

| Surface | Location | Prior gaps |
| --- | --- | --- |
| Result | `HairAdvisor2ResultPage` / `HairAdvisor2ResultScreen` | No data-quality banner, no AI vs rule-based label, compare showed summary toast only |
| INCI list | `HairAdvisor2IngredientsPage` / `HairAdvisor2IngredientsScreen` | Raw label text only; no known/unknown resolution |
| INCI detail | `HairAdvisor2IngredientDetailPage` / `HairAdvisor2IngredientDetailScreen` | Uzbek hard-coded; no evidence/sources block |
| API types | `lib/api/hair-advisor.ts`, `apps/mobile/src/api/hair-advisor.ts` | Missing `ingredient_resolution`, `uncertainty`, versioning fields |
| Compare | Web dialog / mobile modal | Could imply scores; backend `safety_score` not shown in UI |

Scanner, pick, recover, and history flows remain API-backed (existing `fetchHairScanHistory` on scan page); no client-side history DB.

---

## Integration mapping (backend → UI)

| Backend capability | Web | Mobile |
| --- | --- | --- |
| `ingredient_resolution` | INCI list badges + legend | INCI list (partial; result banner wired) |
| Canonical / alias display | List + detail | Detail (ingredient screen still minimal) |
| `uncertainty` / `data_confidence` | Data quality banner | `HairAdvisorDataQualityCard` |
| `verified_facts` / `catalog_tier` | Banner + disclaimers | Same card |
| `generated_explanation` / `ai_operation` | `HairAdvisorExplanationProvenance` | `HairAdvisorExplanationFootnote` |
| `explanation_uz` + bullets/cautions | Existing sections (empty → em dash) | Existing cards |
| Ingredient detail + evidence | Detail page sources list | Evidence block in mobile detail (basic) |
| `multilingual_names` | `ingredientDisplayName()` by `i18n.language` | Same helper |
| Product comparison | `HairAdvisorCompareSheet` + `data_quality_note` | Modal + `HairAdvisorCompareSummary` |
| Analysis history | Scan page modal (`fetchHairScanHistory`) | Unchanged stack navigation |

Shared parsing: `packages/shared/src/hair-advisor-intelligence.ts`.

Customer ingredient API extension: `multilingual_names`, `data_quality_status` in `build_ingredient_detail`.

---

## UX principles applied

- **Verified vs AI:** Provenance chip distinguishes deterministic/mock/Gemini interpretation.
- **Honest gaps:** Empty benefits, unknown tokens, incomplete INCI, and comparison `data_quality_note` surfaced explicitly.
- **No fabricated scores:** UI does not render `safety_score` or concentration claims; comparison shows ingredient counts + recommendation labels from backend only.
- **Theme:** Existing MySaloon grayscale cards (`#F7F7F8`, `#111111`, status greens/ambers) preserved.

---

## Tests performed

| Layer | Command / action | Outcome |
| --- | --- | --- |
| Unit | `apps/user` Vitest `hair-advisor-intelligence.test.ts` | **Intended** — run locally after `npm install` (parses resolution + comparison) |
| Backend | `hair_advisor` tests on SQLite | **Blocked** in this workspace by unrelated `content_seo` import error on current tree; intelligence backend validated on `256ce7a0` per backend report |
| Web demo | Route `/ai-style/care/ingredient/result/demo` | Manual: demo payload includes `ingredient_resolution` + mock provider (**screenshot not captured in this pass**) |
| Mobile | Expo device | **Not verified on physical device** in this pass; code integrated on `HairAdvisor2ResultScreen` |
| E2E | Playwright hair-advisor specs | Not re-run (existing specs mocked API); scanner history flow unchanged |

---

## Files touched (high level)

- `packages/shared/src/hair-advisor-intelligence.ts` (+ export in `package.json`)
- `apps/user`: Result / INCI / detail components, API types, i18n uz/ru/en, demo payload
- `apps/mobile`: `HairAdvisorIntelBlocks`, result screen, `package.json` shared dep, en i18n
- `backend/hair_advisor/services/ingredient_detail.py` (customer multilingual + quality fields)

---

## Known follow-ups

1. Align mobile INCI list/detail screens with web resolution badges (currently web-complete; mobile list still legacy).
2. Re-link `@mybarber/shared` export in monorepo `node_modules` (`npm install` at repo root) and switch imports back to package export.
3. Capture Playwright screenshot of demo result + comparison sheet for release evidence.
4. Run full `hair_advisor` suite after resolving `content_seo.models.ContentAiJob` drift on integration branch.

---

## Out of scope (confirmed)

- Paid Gemini calls (`HAIR_ADVISOR_ALLOW_LIVE_LLM` remains off)
- Production deployment and `main` merge
- Persisting scans/analysis in browser storage