# MySaloon — Hair Advisor Admin Management Studio Report

**Date:** 2026-11-29  
**Branch:** `feat/hair-advisor-admin-studio`  
**Isolated worktree:** `C:\Users\PC\Desktop\My_barber_feat_hair_advisor_admin_studio`  
**Base:** `feat/hair-advisor-backend-intelligence` @ `256ce7a0`  
**Prerequisite report:** [MYSALOON_HAIR_ADVISOR_BACKEND_INTELLIGENCE_REPORT.md](./MYSALOON_HAIR_ADVISOR_BACKEND_INTELLIGENCE_REPORT.md)

**Merge / deploy / production DB / paid AI:** not performed in this pass.

---

## Executive summary

This pass delivers a **complete admin management surface** for existing Hair Advisor backend APIs under **Parvarish**, reusing admin auth (`IsAdmin` + `AdminPrincipal`), TanStack Router, shadcn/ui tokens, TanStack Query, and `AuditLog`. No duplicate backend app. All authoritative reads/writes go through `/api/v1/admin/hair-advisor/*` and existing product-verification routes.

---

## Admin modules (UI routes)

| Module | Route | Backend |
| --- | --- | --- |
| Overview (extended KPIs) | `/admin/parvarish` | `GET /admin/hair-advisor/stats/` (+ parvarish stats) |
| Product catalog | `/admin/parvarish/catalog`, `/admin/parvarish/catalog/:productId` | `GET/PATCH /admin/hair-advisor/products/` |
| Ingredient KB | `/admin/parvarish/ingredients` | `GET/PATCH /admin/hair-advisor/ingredients/` |
| Unknown ingredients | `/admin/parvarish/unknown-ingredients` | `GET/POST /admin/hair-advisor/unknown-ingredients/` |
| AI / analysis ops | `/admin/parvarish/operations` | `GET /admin/hair-advisor/operations/` |
| Product correction workflow (existing) | `/admin/parvarish/verification` | `product-verification/*` |
| Missing products (existing) | `/admin/parvarish/missing-products` | missing-products dashboard |

Navigation: **Parvarish** tab bar + **AdminShell** Parvarish section updated. Content Studio routes unchanged (not present on this branch).

---

## Backend changes (compatible contracts)

| Addition | Purpose |
| --- | --- |
| `admin_product_catalog_views.py` | Paginated `HairProduct` list, detail (sources, linked ingredients, audit), PATCH corrections |
| Extended `AdminHairAdvisorStatsView` | Hair product quality counts, unknown queue metrics, `analyses_total` |
| Extended ingredient / unknown / operations views | Pagination, evidence + audit on ingredient detail, alias/dismiss unknown actions, privacy-safe analysis metadata (`has_verified_facts`, `has_generated_explanation`, no full `result` in ops list) |

**No localStorage / IndexedDB** for catalog data — UI uses query cache only.

---

## Security

- All new endpoints: `permission_classes = [IsAdmin]`.
- Mutations call `_audit_admin` → `AuditLog` (`hair_advisor.product_update`, `hair_advisor.ingredient_update`, `hair_advisor.unknown_ingredient_*`).
- Operations API omits full analysis JSON and user PII; failed scans expose codes only.

---

## Testing evidence

| Check | Result |
| --- | --- |
| `python manage.py test hair_advisor.tests.test_admin_studio_api hair_advisor.tests.test_admin_intelligence` | **8 OK** (SQLite, `MYSALOON_FORCE_SQLITE_TESTS=1`) |
| `python manage.py test hair_advisor` | **OK** (full suite, SQLite) |
| `apps/admin` `npm run build` | **OK** (route tree regenerated) |
| CI workflow | `.github/workflows/hair-advisor-postgres.yml` — migrate `hair_advisor` on Postgres 16 + admin studio tests |

---

## Migration 0005 (PostgreSQL CI)

Workflow runs:

```bash
TEST_DATABASE_URL=postgres://test:test@localhost:5432/test python manage.py migrate hair_advisor --noinput
python manage.py test hair_advisor.tests.test_admin_studio_api ...
```

Covers `0005_ingredient_intelligence` (`UnknownIngredientOccurrence`, ingredient fields, analysis fingerprint fields).

---

## Screenshots

Build-verified admin bundle: `apps/admin/dist/client/`.

To capture live screenshots locally (requires admin JWT + API):

1. `npm run dev:admin` (port 3001)
2. Log in as admin → **Parvarish** → new tabs (Katalog, Ingredientlar, Noma'lum, AI ops)

Suggested capture set:

- Overview KPI grid with Hair Advisor studio section
- Catalog list with quality filter
- Product detail with INCI editor + audit block
- Unknown ingredient row with link/alias actions
- Operations tables (failed scans + analysis metadata)

---

## Honest gaps

| Gap | Notes |
| --- | --- |
| Unknown → product references | Sample products via `ingredient_list_raw` substring match (not a dedicated FK graph) |
| Dedicated audit UI for verification | Still on candidate detail (`/verification`); product catalog has per-product audit slice |
| Live admin screenshots in-repo | Requires authenticated session; paths documented above |
| Main CI job | Root `ci.yml` still excludes `hair_advisor` on every PR — use `hair-advisor-postgres.yml` on feature branches |

---

## Git

| Item | Value |
| --- | --- |
| Worktree | `My_barber_feat_hair_advisor_admin_studio` |
| Branch | `feat/hair-advisor-admin-studio` |

Push: `origin/feat/hair-advisor-admin-studio` (no merge to `main`).