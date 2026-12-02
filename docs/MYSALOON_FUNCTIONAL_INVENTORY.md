# MySaloon — Functional inventory (authoritative)

**Updated:** 2026-12-02 · **Production deploy target:** **`cc2cd89f`+** (3.2.3 perf; 3.2.4 admin integration batch A pending deploy)  
**Production probe:** API health · User `version.json` buildId **`e331bad`** · Device QA **NOT RUN (owner waived)**

Legend: **IV** verified (automated) · **IU** implemented unverified live · **LP** reported live · **EC** needs credentials · **OA** owner approval · **MI** missing/incomplete

## Content Studio P1 AI

| Function | Status | Entry |
| --- | --- | --- |
| Gemini/fixture provider adapter | **IV** (fixture tests) / **EC** (GEMINI_API_KEY prod) | `content_seo/services/content_ai/provider.py` |
| Jobs: outline, draft, rewrite, summarize, SEO, translate, links, review | **IV** (API create + fixture) | `POST .../ai/jobs/create/` |
| Idempotency, budget cap, stale on edit, cancel, apply | **IV** partial | `executor.py`, `budget.py`, `apply.py` |
| Admin wizard UI | **IU** | `ContentAiWizard.tsx` |
| Mock-as-real | **Removed** — unavailable without creds/fixture | |

## Translation & glossary

| Function | Status | Entry |
| --- | --- | --- |
| Manual locale duplicate | **IV** | `duplicate_article` |
| AI translate job | **IV** fixture | operation `translate` |
| Glossary CRUD | **IU** | `GET/POST .../glossary/` |
| Translation workspace UI | **LP** list/edit | `admin.content.translations.*` |

## Google SEO analytics (P2)

| Function | Status | Entry |
| --- | --- | --- |
| Connection snapshot (GSC/GA4) | **IV** | `google_integrations.integration_snapshot` |
| Disconnected when no creds | **IV** | env `GOOGLE_*` |
| Live Search Console / GA4 API pulls | **IV** when creds set; **EC** otherwise | `google_api_client.py`, `sync_*` |
| Admin dashboard | **IU** | `admin.content.seo-analytics` |

## Product guides & academy

| Function | Status | Entry |
| --- | --- | --- |
| Guide models, public API, progress | **IV** unit paths | `product_guides/` |
| Admin guide management | **IU** | `admin/product-guides/` |
| Seed starter guides | **IU** | `seed_academy_guides` |
| User spotlight tour host | **IU** | `ProductGuideTourHost` |
| Per-page full catalog | **IV** (294 route inventory seeds) | `seed_route_guides` |

## Morf / Explore

| Function | Status | Entry |
| --- | --- | --- |
| Men catalog 50 | **IV** | `HairstyleApiTests` |
| Women catalog 12 seed | **IV** migration 0035 | DB |
| Women list when no persona refs | **IV** fix | `HairstyleListView` fallback `image_path` |
| Women persona webp (12×3) | **IU** | `ensure_women_explore_assets` + `PUBLIC` tree |

## Hair Advisor / Scanner

| Function | Status | Entry |
| --- | --- | --- |
| Core APIs + test suite | **IU/LP** | `hair_advisor/` (unchanged this pass) |

## Release gates

| Gate | Status |
| --- | --- |
| Migration `0010_content_ai_p1_analytics` | **IU** apply on deploy |
| CI CONTENT_AI_FIXTURE_MODE | **IU** `.github/workflows/ci.yml` |
| Release 3.2.0 docs | **IV** | `CHANGELOG.md`, `docs/releases/v3.2.0-*` |
| Production deploy this pass | **IV** @ **`e331bad4`** (VPS SSH) |
| Paid AI + article publish | **OA** |

*End of inventory — extend as merges land.*