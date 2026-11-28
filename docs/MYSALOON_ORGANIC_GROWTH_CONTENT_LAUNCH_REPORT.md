# MySaloon — organic growth & SEO content launch plan

**Date:** 2026-11-28  
**Evidence base:** Live `mysaloon.uz` + `api.mysaloon.uz` (2026-11-28 ~19:00 UTC+5), repo `main` @ `b8c4121d`, production FE `77aba739`, production API `3caad448`  
**Branch for deliverable:** `feat/organic-growth-content-launch-engine` (documentation only; **no deploy, no publish, no production DB writes**)

---

## Executive summary

International Explore SEO is **live and measurable** (hreflang, `html lang`, sitemap entries, SEO score 100 on Explore). **Organic content is not yet live:** production Content API returns **0 published articles** and **404** for all three Phase 1 slugs. Draft copy exists in the repository (`backend/content_seo/phase1_articles.py`); **production PostgreSQL likely does not carry Phase 1 draft rows** until `content_seo` migrations **0003–0005** are applied in a **separate owner-approved backend deploy** (explicitly out of scope for the recent frontend-only SEO release).

**Launch posture:** Editorial work on the three priority guides is **ready for owner review** in source; **publication remains BLOCKED** on production data + publish workflow + one UX/SEO guard (unpublished guide URLs return HTTP 200 with default site title).

---

## Phase 1 — Production SEO inventory (measured)

### Crawl assets

| Asset | URL | Status | Evidence |
| --- | --- | --- | --- |
| `robots.txt` | https://mysaloon.uz/robots.txt | 200 | `Allow: /`, `Disallow: /wallet`, `/auth`, `/api/`, `/dev/`; `Sitemap: https://mysaloon.uz/sitemap.xml` |
| Sitemap index | https://mysaloon.uz/sitemap.xml | 200 | 8 child sitemaps, `lastmod` 2026-11-28 |

### Child sitemaps (`<loc>` counts, live)

| Sitemap | Locs | Notes |
| --- | ---: | --- |
| `sitemap-static.xml` | **19** | Home cluster, booking, explore UZ/RU/EN, legal, **also** `/ai-style`, `/ai-style/chat`, `/today`, `/top`, `/compare`, `/guides` |
| `sitemap-morf.xml` | **21** | Morf marketing hubs × locales |
| `sitemap-styles.xml` | **62** | Hairstyle detail pages (`/explore/{id}`) |
| `sitemap-images.xml` | **62** | Image extensions for catalog personas |
| `sitemap-categories.xml` | **9** | `/explore/category/*` |
| `sitemap-blog.xml` | **0** | **No published articles** |
| `sitemap-salons.xml` | **0** | Dynamic salon index empty at fetch time |
| `sitemap-barbers.xml` | **0** | Dynamic barber index empty at fetch time |

**Approximate indexable URL rows in sitemaps:** ~**194** loc entries (styles + images overlap conceptually but are separate files).

### Explore & international (verified live)

| Route | HTTP | `html lang` | hreflang alts | SEO title pattern |
| --- | :---: | --- | :---: | --- |
| `/explore` | 200 | uz | 4 | Localized registry title (UZ) |
| `/en/explore` | 200 | en | 4 | EN catalog title |
| `/ru/explore` | 200 | ru | 4 | RU catalog title |

See [`docs/MYSALOON_INTERNATIONAL_SEO_PRODUCTION_DEPLOYMENT_REPORT.md`](MYSALOON_INTERNATIONAL_SEO_PRODUCTION_DEPLOYMENT_REPORT.md).

### Hairstyle & category coverage

- **62** models in sitemap-styles / API `GET /api/v1/hairstyles/` (live count).
- **9** category landings in `sitemap-categories.xml` (e.g. `mens-haircuts`, `fade-haircuts`, `curly-hairstyles`).
- Detail URLs remain **`/explore/{slug-or-id}`**; try-on **`/explore/{id}/try`** (unchanged).

### Guides & articles (production)

| Surface | HTTP (sample) | API | Sitemap |
| --- | --- | --- | --- |
| `/guides` | 200, `lang=uz` | List **0** published | Index list page in static sitemap only |
| `/guides/virtual-soch-turmagini-sinab-korish` | **200** | Detail **404** | **Not** in `sitemap-blog` |
| Priority slugs × 3 | SPA shell 200 | **404** each | **0** blog locs |

**Finding — orphan / thin URL risk:** Unpublished article paths return **HTTP 200** with initial `<title>mysaloon.uz — Online salon bron qilish</title>` and **no `noindex` in first HTML**. Client UI shows “missing article” after API 404. URLs are **not** in the blog sitemap, but crawlers may still discover internal links when guides go live. **Recommendation before publish:** server-side `noindex` or true **404** for unknown slugs (code change — not executed in this pass).

### Private / noindex (spot checks)

| Path | HTTP | Initial robots meta |
| --- | :---: | --- |
| `/wallet` | 200 | **`noindex, nofollow`** ✓ |
| `/ai-style` | 200 | (no robots in sampled shell; product — in static sitemap) |
| `/ai-style/care/ingredient` | 200 | App marks authenticated scanner subtree **noindex** in registry (`noindex.ts` prefix) — verify post-hydration |
| `/dev/` | **307** | Disallowed in robots |

### Structured data (Explore sample)

Production inject includes **Organization**, **WebSite**, **Service** JSON-LD on Explore (per SEO release). Article **Article** / **FAQ** JSON-LD is wired for **published** guide responses in app code; **not observed live** (no published articles).

### Issues identified (evidence-backed)

| Issue | Severity | Evidence |
| --- | --- | --- |
| Zero blog sitemap URLs | Expected | `sitemap-blog.xml` loc count **0**; API list **0** |
| Draft guide URLs 200 + generic title | **Medium** (pre-publish) | Live fetch `/guides/virtual-soch-turmagini-sinab-korish` |
| Empty salon/barber sitemaps | Low | 0 locs — no orphan URLs, limited local SEO surface |
| `/ai-style` in static sitemap | Low | Policy choice — product vs marketing; monitor cannibalization with `/morf-ai/try-on` |

**Not measured this pass:** exhaustive broken-link crawl, duplicate canonical audit across all 62 styles, full image ALT audit on every persona file.

---

## Phase 2 — Article inventory (repository + production API)

### Production API (`api.mysaloon.uz`, 2026-11-28)

```
GET /api/v1/content/articles/           → 0 rows
GET /api/v1/content/articles/{slug}/    → 404 (all three priority slugs)
```

### Repository drafts (`phase1_articles.py` / migrations)

| Slug | UZ/RU/EN in repo | Category | Production status |
| --- | --- | --- | --- |
| `virtual-soch-turmagini-sinab-korish` | Full copy ×3 | morf-ai | **Not on public API** |
| `textured-crop-soch-turmagi` | Full copy ×3 | styles | **Not on public API** |
| `shampun-tarkibini-tekshirish` | Full copy ×3 | hair-advisor | **Not on public API** |

**Publication approval:** All **`status=draft`**, `published_at` empty in seed design. **Owner publish required** per locale (or coordinated multi-locale publish for hreflang).

**Backend note:** Phase 1 content ships with Django migrations **0003–0005**. Production backend remains **`3caad448`**; unified release docs state production had **0001–0002** only. Treat **DB seed presence on VPS as unverified** until owner runs `showmigrations content_seo` on server.

---

## Phase 3 — Editorial quality (priority articles)

Review against [`docs/SEO_PHASE1_CONTENT_REPORT.md`](SEO_PHASE1_CONTENT_REPORT.md) and `phase1_articles.py`. Classification **per article** (content in repo, not live).

### 1. `virtual-soch-turmagini-sinab-korish`

| Criterion | Assessment |
| --- | --- |
| Search intent | **Informational / commercial** — virtual try-on before salon visit |
| Language quality | Natural UZ/RU/EN; clear disclaimers (try-on is preview, not guaranteed outcome) |
| Medical / AI claims | **Appropriate limits** — no diagnosis, no “100% match” |
| Internal links | `/ai-style`, `/morf-ai/try-on`, explore models, other two guides |
| Hero / ALT | Catalog WebP + localized ALT (French Crop as **example**, not result) |
| CTA | `/ai-style` → `tryon_cta_click` |
| **Classification** | **READY FOR EDITORIAL APPROVAL** (repo) |

### 2. `textured-crop-soch-turmagi`

| Criterion | Assessment |
| --- | --- |
| Search intent | **Informational** — style education + try-on path |
| Factual anchoring | Links to live catalog `men-textured-crop` (verified on API historically) |
| Internal links | Try-on route, virtual try-on guide, shampoo article |
| CTA | `/explore/men-textured-crop/try` |
| **Classification** | **READY FOR EDITORIAL APPROVAL** (repo) |

### 3. `shampun-tarkibini-tekshirish`

| Criterion | Assessment |
| --- | --- |
| Search intent | **Informational / transactional** — label literacy → scanner |
| Health vs medical | **Cosmetic framing**; states scanner is **not diagnosis**; EU Reg 1223/2009 + CosIng sources cited |
| Internal links | Textured Crop + try-on guides; scanner CTA |
| CTA | `/ai-style/care/ingredient` → `scan_cta_click` |
| **Classification** | **READY FOR EDITORIAL APPROVAL** (repo) — owner must approve legal/source display on publish |

**Production publication for all three:** **BLOCKED** until (1) backend migrations/seed on VPS, (2) owner publish + `published_at`, (3) optional slug-404/noindex hardening.

---

## Phase 4 — Multilingual keyword map

**Volume / CPC / difficulty:** **NOT MEASURED** (no Search Console or Ads Keyword Planner export in this pass). Intent and URL mapping only.

| Cluster (language) | Primary query (working) | Intent | Target URL (existing) | Content type | MySaloon feature | Conversion |
| --- | --- | --- | --- | --- | --- | --- |
| Hairstyle discovery (uz) | soch uslublari katalogi | Info | `/explore` | Landing | Catalog | Open catalog → detail |
| Hairstyle discovery (ru/en) | каталог стилей / hairstyle catalog | Info | `/ru/explore`, `/en/explore` | Landing | Catalog | Same |
| Men's styles (uz) | erkak soch turmagi | Info | `/explore/category/mens-haircuts` | Category | Catalog filter | Detail / try-on |
| Women's styles (uz) | ayol soch turmagi | Info | `/explore/category/womens-haircuts` | Category | Catalog | Detail |
| Textured crop (uz/en/ru) | textured crop soch turmagi / textured crop men | Info | `/explore/men-textured-crop` + guide slug | Model + **draft** article | Try-on | `/explore/men-textured-crop/try` |
| French crop (en/ru) | french crop haircut | Info | `/explore/men-french-crop` | Model | Try-on | Try-on route |
| Fade (uz) | fade soch turmagi | Info | `/explore/category/fade-haircuts` | Category | Catalog | Model detail |
| Short / medium / long | qisqa soch turmagi … | Info | `/explore/category/short-haircuts` etc. | Category | Catalog | Detail |
| Virtual try-on (uz/en/ru) | virtual soch turmagi / try on haircut | Trans | `/morf-ai/try-on`, `/ai-style` | Marketing + app | Morf AI | `ai_tryon_opened` |
| AI hairstyle preview | sinab ko'rish selfie | Trans | Draft guide slug | **Article** | Morf AI | CTA `/ai-style` |
| Shampoo ingredients (uz) | shampun tarkibi | Info/Trans | Draft `shampun-tarkibini-tekshirish` | **Article** | Smart Scanner | `/ai-style/care/ingredient` |
| Barcode scan | ingredient scanner | Trans | `/morf-ai/ingredient-scanner` | Landing | Scanner | Auth scanner route |
| Hair care products | parvarish mahsuloti | Info | `/ai-style/care` (app) | App hub | Hair Advisor | Scanner / advisor |
| Salon booking (uz) | sartaroshxona bron | Trans | `/booking`, `/map` | Landing | Booking | Booking flow |

**Cannibalization guard:** Keep **`/explore`** as catalog hub; style-specific queries → **model detail** or **one** guide per slug; marketing queries → **Morf landings**; avoid duplicating full catalog text in articles.

---

## Phase 5 — Organic conversion paths (existing product)

| Journey | Entry (SEO) | Steps (as implemented) | CTA / event |
| --- | --- | --- | --- |
| Google → Explore → detail → try-on | `/explore`, locale explores | Catalog → `ExploreRoutePage` → `/$styleId` → try link | `catalog_opened`, `hairstyle_model_view`, try-on route |
| Google → guide → Morf | `/guides/{slug}` (future) | `GuideArticleView` → CTA | `blog_article_view`, `tryon_cta_click` |
| Google → shampoo guide → scanner | Draft shampoo article | CTA → `/ai-style/care/ingredient` | `scan_cta_click` |
| Google → Morf landing → try-on | `/morf-ai/try-on` | Marketing → `/ai-style` | `organic_landing_view` on guides/categories |
| Google → scanner landing | `/morf-ai/ingredient-scanner` | → auth care scanner | `barcode_scan_started` (downstream) |

**Auth:** Scanner and try-on may require login for full features; `requireAuth` unchanged. **No new popups** proposed.

**Return nav:** Article chrome uses `PageHeader` back → `/guides` (localized).

---

## Phase 6 — Google Search Console readiness

| Item | Status |
| --- | --- |
| Authorized GSC access in this session | **Unavailable** — no owner Search Console session or API token |
| Domain property (`mysaloon.uz`) | **NOT VERIFIED** in this pass |
| HTML tag / DNS verification file in repo | **Not found** in codebase search |

### Owner checklist (after access granted)

1. Add **Domain** or **URL-prefix** property for `https://mysaloon.uz/`.
2. Submit **`https://mysaloon.uz/sitemap.xml`** (re-submit after first article publish).
3. URL Inspection: `/explore`, `/en/explore`, `/ru/explore`, first published guide URL.
4. Monitor **International targeting** / hreflang reports for explore + future guides.
5. **Pages** + **Core Web Vitals** — compare Explore live medians in [`docs/mysaloon-v3-qa/lighthouse-live-seo-deploy/`](mysaloon-v3-qa/lighthouse-live-seo-deploy/) (SEO 100; LCP ~6.6–7.1 s TLS, Nov 2026).

**Do not claim** impressions, clicks, rankings, or indexing until GSC export exists.

---

## Phase 7 — Organic analytics

### First-party (`/api/v1/analytics/events/`)

| Event | Present | Typical trigger |
| --- | :---: | --- |
| `organic_landing_view` | ✓ | Google referrer props on guides discovery, category landings |
| `catalog_opened` | ✓ | Explore mount |
| `hairstyle_model_view` | ✓ | Style detail |
| `blog_article_view` | ✓ | Guide article loaded |
| `tryon_cta_click` | ✓ | Guide CTA + related |
| `scan_cta_click` | ✓ | Shampoo guide CTA |
| `ai_tryon_opened` | ✓ | `/ai-style` |
| `barcode_scan_started` / `completed` | ✓ | Scanner flows |
| `registration_completed` / `login_completed` | ✓ | Auth |
| `page_view` / `session_start` | ✓ (types exist; wiring via product surfaces) |

**Privacy:** `trackEvent` strips password/token-like props; no selfie/barcode payload in analytics queue.

### GA4 (`ga.ts`, production ID `G-E6F8X2K4R3`)

- **Page views** via `trackPageView` (prod only).
- **Auth** mapped to `sign_up` / `login`.
- Custom MySaloon events are **primarily** first-party API; confirm GA4 custom definitions before dashboards.

### Funnel (measurable, post-publish)

`organic_landing_view` (guides/explore) → `blog_article_view` or `catalog_opened` → `tryon_cta_click` / `scan_cta_click` → `ai_tryon_opened` or `barcode_scan_started` → `registration_completed`.

**Gap:** No dedicated `guides_index_view` name; use `organic_landing_view` on `/guides` or add event later (not implemented here).

---

## Phase 8 — 30-day editorial calendar (draft — **not auto-publish**)

| Week | Topic | Lang | Intent | Slug / URL | Feature | Status |
| --- | --- | --- | --- | --- | --- | --- |
| W1 D1–3 | Owner editorial sign-off pass (3 priority) | uz/ru/en | — | Existing three slugs | — | **Awaiting owner** |
| W1 D4–7 | Publish **virtual try-on** (pilot, uz first) | uz | Trans | `virtual-soch-turmagini-sinab-korish` | Morf AI | **Blocked** (DB + publish) |
| W2 | Publish RU+EN try-on locales | ru/en | Trans | same slug | Morf AI | Blocked |
| W2 | Publish **Textured Crop** cluster | uz → ru/en | Info | `textured-crop-soch-turmagi` | Catalog + try-on | Blocked |
| W3 | Publish **Shampoo scanner** cluster | uz → ru/en | Info/Trans | `shampun-tarkibini-tekshirish` | Hair Advisor | Blocked |
| W3 | Internal link pass from 62 models → guides | uz | Info | Explore detail copy (existing links) | Catalog | Optional content tweak |
| W4 | **Fade haircuts** category reinforcement | uz | Info | `/explore/category/fade-haircuts` | Catalog | Indexable today |
| W4 | **French Crop** model spotlight (short note) | en | Info | `/explore/men-french-crop` | Try-on | **New brief** — propose slug `french-crop-haircut-guide` only after owner approves outline |
| W4 | GSC review + sitemap resubmit | — | — | — | — | Owner |

No mass-generated pages. New slugs beyond Phase 1 require **separate** editorial approval.

---

## Phase 9 — Staging content verification

| Check | Result |
| --- | --- |
| Local API `:8001` draft preview | **`preview=1` → 404** (`CONTENT_DRAFT_PREVIEW` off; QA DB without prod seed) |
| Port 8000 | **Not used** |
| Responsive screenshots (390 / 768 / 1440) this pass | **Reused prior evidence** — [`docs/SEO_PHASE1_CONTENT_REPORT.md`](SEO_PHASE1_CONTENT_REPORT.md) (`docs/seo-phase1/screenshots/*`) |

**When owner enables staging preview:** `CONTENT_DRAFT_PREVIEW=true` on isolated backend + repeat Playwright at 390/768/1440 with `?preview=1` (see `v3-polish-verification.spec.ts` pattern).

**Draft protection (code):** Public list/published-only; preview `noindex`; blog sitemap **published-only** (`fetchBlogSitemapUrls`).

---

## Phase 10 — Publication readiness & blockers

### Article classifications (final)

| Article | Editorial | Production publish |
| --- | --- | --- |
| `virtual-soch-turmagini-sinab-korish` | **READY FOR EDITORIAL APPROVAL** | **BLOCKED** |
| `textured-crop-soch-turmagi` | **READY FOR EDITORIAL APPROVAL** | **BLOCKED** |
| `shampun-tarkibini-tekshirish` | **READY FOR EDITORIAL APPROVAL** | **BLOCKED** |

### Owner approval requirements

1. **Legal/editorial sign-off** on UZ/RU/EN copy (especially shampoo regulatory cites).
2. **Backend deploy decision:** apply `content_seo` **0003–0005** on VPS (separate from SEO FE release) **without** publishing until `status=published`.
3. **Publish order:** recommend **UZ pilot** → validate GSC URL inspection → RU/EN hreflang cluster.
4. **Optional engineering (pre-publish):** HTTP **404** or `noindex` for guide slugs with no published locale.
5. **GSC** property verify + sitemap submit.
6. **Do not** enable `CONTENT_DRAFT_PREVIEW` on production.

### Remaining risks

- Soft **200** on missing guide slugs.
- `keyword-clusters.ts` still uses **“estimate:”** labels in code — **do not** treat as measured traffic (report uses NOT MEASURED).
- Salon/barber sitemap empty — limited local long-tail until salon graph grows.

---

## References

- [`docs/MYSALOON_INTERNATIONAL_SEO_PRODUCTION_DEPLOYMENT_REPORT.md`](MYSALOON_INTERNATIONAL_SEO_PRODUCTION_DEPLOYMENT_REPORT.md)
- [`docs/MYSALOON_INTERNATIONAL_SEO_FINAL_QA_REPORT.md`](MYSALOON_INTERNATIONAL_SEO_FINAL_QA_REPORT.md)
- [`docs/SEO_PHASE1_CONTENT_REPORT.md`](SEO_PHASE1_CONTENT_REPORT.md)
- [`backend/content_seo/phase1_articles.py`](../backend/content_seo/phase1_articles.py)
- [`apps/user/src/lib/analytics.ts`](../apps/user/src/lib/analytics.ts)