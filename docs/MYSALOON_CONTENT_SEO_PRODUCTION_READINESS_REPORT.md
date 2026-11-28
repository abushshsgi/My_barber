# MySaloon — Content SEO production readiness report

**Date:** 2026-11-28  
**Branch:** `feat/content-seo-production-readiness`  
**Live references (read-only):** `mysaloon.uz` build `77aba73`, `api.mysaloon.uz`  
**Scope:** Phases 1–13 audit + engineering fixes for draft/404 hardening. **No production DB writes, no publish, no deploy.**

---

## Executive summary

| Area | Verdict |
| --- | --- |
| International Explore SEO | **LIVE** (unchanged) |
| Content API (public) | **0 published** articles; priority slugs **HTTP 404** |
| Draft security (`preview=1` on production) | **PASS** — still 404 |
| Soft-200 on draft guide URLs | **FIXED in branch** — Nitro returns **404 + noindex** when API confirms not found / draft (public) |
| Phase 1 DB seed | **Likely present** (migrations 0003–0005 applied per unified deploy report); **row counts not verified on VPS** |
| Data import needed on production | **CONDITIONAL** — run `import_phase1_content --dry-run` on VPS only if migrations ran but rows missing |
| Engineering release | **READY FOR OWNER DEPLOYMENT APPROVAL** (frontend user app only) |
| First article publish | **BLOCKED** until owner editorial + publish workflow |

---

## Phase 1 — Production database reconciliation (read-only)

### Deployed SHAs (measured)

| Layer | Evidence |
| --- | --- |
| Frontend `version.json` | `buildId` **77aba73** (2026-11-28) |
| Backend Git (unified report) | **3caad448** (same monorepo SHA as post-unified release) |
| Organic growth note | FE **77aba739** — minor doc drift vs live `77aba73` |

**Owner action to close ambiguity:** `ssh` → `cd /var/www/mysaloon/source && git rev-parse HEAD && python manage.py showmigrations content_seo`

### Public API audit (`api.mysaloon.uz`, 2026-11-28)

| Check | Result |
| --- | --- |
| `GET /api/v1/content/articles/` | **200**, **0** cards |
| Priority slug detail (uz, no preview) | **404** × 3 |
| `?preview=1` on production | **404** (`CONTENT_DRAFT_PREVIEW` off — expected) |
| `sitemap-blog.xml` | **0** `<loc>` |

### Interpreting conflicting reports

| Source | Claim |
| --- | --- |
| [`MYSALOON_UNIFIED_PRODUCTION_DEPLOYMENT_REPORT.md`](MYSALOON_UNIFIED_PRODUCTION_DEPLOYMENT_REPORT.md) | Migrations **0001–0005** applied; Phase 1 rows **draft** |
| [`MYSALOON_ORGANIC_GROWTH_CONTENT_LAUNCH_REPORT.md`](MYSALOON_ORGANIC_GROWTH_CONTENT_LAUNCH_REPORT.md) | Cautious: seed “likely” missing until owner verifies |

**Reconciliation:** Public **404** is consistent with **either** (a) draft rows present but filtered by `_published()`, or (b) rows absent. It is **not** proof of missing migrations. Production `preview=1` → **404** supports draft protection; it does **not** distinguish missing rows vs preview disabled.

### Priority slugs — public surface status

| Slug | Public API | Public HTML (pre-fix live) | Classification |
| --- | --- | --- | --- |
| `virtual-soch-turmagini-sinab-korish` | 404 | was **200** SPA shell | **Draft or absent** (not published) |
| `textured-crop-soch-turmagi` | 404 | was **200** | Same |
| `shampun-tarkibini-tekshirish` | 404 | was **200** | Same |

### Isolated migration + import dry-run (SQLite test DB, not production)

`python manage.py test content_seo` on fresh DB after migrations:

```
import_phase1_content --dry-run → create=0, skip_existing_draft=9, skip_published=0
```

→ Migrations **0004/0005** already seed **9** Phase 1 rows (3 slugs × 3 locales) as **draft**.

**Required production data change:** **None** if `showmigrations` shows 0004–0005 applied. **Else:** owner-approved migrate + optional `import_phase1_content` (no `--dry-run`).

---

## Phase 2 — Idempotent content import

**Command:** `python manage.py import_phase1_content [--dry-run]`

| Rule | Implemented |
| --- | --- |
| Create missing slug/locale only | ✓ |
| Skip existing drafts (preserve editorial) | ✓ |
| Never overwrite **published** | ✓ |
| Default new rows to **draft** | ✓ |
| Dry-run + counts | ✓ |
| Transaction on write | ✓ |

**Tests:** `backend/content_seo/tests_import_phase1.py` (3 cases) — **PASS**.

---

## Phase 3 — Article HTTP status correction

**Changes (frontend `apps/user`):**

- `probeGuideArticle()` — distinguishes **found**, **not_found** (API 404 / draft without preview), **unavailable** (5xx/network).
- `injectSeoIntoHtml` — guide slug **not_found** → **HTTP 404**, `guideNotFoundHead()` (noindex), `Cache-Control: private, no-store`.
- Route loaders — `throw notFound()` when probe is **not_found** (hydrated UI = existing 404 component).
- **Unavailable** API → no false 404 (legacy 200 shell).

**Regression:** Playwright `unknown guide slug returns 404` — **PASS** (with `CONTENT_API_URL=https://api.mysaloon.uz`).

---

## Phase 4 — Draft security

| Check | Result |
| --- | --- |
| `CONTENT_DRAFT_PREVIEW` on production | **Off** (preview API 404) |
| `?preview=1` without flag | **404** |
| Public list | Published only |
| Blog sitemap | Published only (existing) |
| Draft noindex on authorized preview | **In code** (`guideHead` / client `syncGuideDocumentHead`) |
| Shared cache on 404 / noindex guides | **no-store** on branch |

---

## Phase 5 — Editorial content review

Per [`SEO_PHASE1_CONTENT_REPORT.md`](SEO_PHASE1_CONTENT_REPORT.md) and `phase1_articles.py`:

| Article | UZ/RU/EN | Editorial | Notes |
| --- | --- | --- | --- |
| `virtual-soch-turmagini-sinab-korish` | Complete | **READY FOR OWNER PUBLICATION APPROVAL** | Try-on disclaimers; CTA `/ai-style` |
| `textured-crop-soch-turmagi` | Complete | **READY FOR OWNER PUBLICATION APPROVAL** | Catalog anchor `men-textured-crop` |
| `shampun-tarkibini-tekshirish` | Complete | **READY FOR OWNER PUBLICATION APPROVAL** | Cosmetic framing; EU/CosIng sources |

No fabricated credentials or medical guarantees identified in repository copy.

---

## Phase 6 — Visual article QA

| Item | Status |
| --- | --- |
| New 390 / 768 / 1440 screenshots this pass | **Not captured** — local `:8000` not used; Neon `.env` blocks local full stack |
| Prior evidence | [`docs/SEO_PHASE1_CONTENT_REPORT.md`](SEO_PHASE1_CONTENT_REPORT.md) (`docs/seo-phase1/screenshots/*`) |
| Blocker for fresh shots | Owner QA: backend `:8001` + `CONTENT_DRAFT_PREVIEW=true` + `CONTENT_DRAFT_PREVIEW=1` on user SSR |

---

## Phase 7 — Article SEO validation

| Item | Status |
| --- | --- |
| Published fixture SEO | **Not live-tested** (0 published) |
| Draft preview SEO (prior local) | Documented in SEO Phase 1 report |
| 404 guide SEO | **Verified** in branch (noindex, localized title) |
| hreflang on publish | Code path unchanged — published locales only |

---

## Phase 8 — Organic conversion verification

| Journey | Destinations (repo) | Events |
| --- | --- | --- |
| Virtual try-on guide | `/ai-style`, `/morf-ai/try-on`, explore models | `blog_article_view`, `tryon_cta_click` |
| Textured Crop | `/explore/men-textured-crop/try` | `tryon_cta_click` |
| Shampoo | `/ai-style/care/ingredient` | `scan_cta_click` |

No duplicate tracking added. No paid AI execution in this pass.

---

## Phase 9 — Google Search Console readiness (owner checklist)

1. Add domain or URL-prefix property for `https://mysaloon.uz/`.
2. Complete DNS TXT or HTML file verification (no DNS changes made here).
3. Submit `https://mysaloon.uz/sitemap.xml` (safe before articles).
4. After first publish: URL Inspection per guide locale URL.
5. Monitor hreflang / International targeting for Explore + guides.
6. Track CWV and indexing; **do not** treat this doc as GSC data.

---

## Phase 10 — Safe publication workflow

See [`MYSALOON_FIRST_ARTICLE_PUBLICATION_PLAN.md`](MYSALOON_FIRST_ARTICLE_PUBLICATION_PLAN.md).

**Unpublish:** Django admin → set `status=draft`, clear `published_at` → article drops from API list and `sitemap-blog`.

---

## Phase 11 — Regression QA

| Suite | Result |
| --- | --- |
| `npm run build` (user) | **PASS** |
| Vitest `guide-seo.probe.test.ts` | **PASS** (5) |
| Django `content_seo` | **PASS** (7) |
| Playwright SEO (404 guide case) | **PASS** |
| Full Playwright / scanner / TS baseline | **Not re-run entire matrix** this pass |

**Targeted new coverage:** probe API states, import idempotency, guide 404 e2e.

---

## Phase 12 — Release separation

| Change set | Layer | Deploy? |
| --- | --- | --- |
| **A** Guide 404 + noindex + draft cache headers | `apps/user` | **Yes** (frontend) |
| **B** `import_phase1_content` command | `backend` | **Optional** — only if VPS dry-run shows gaps |
| **C** Publication plan + this report | docs | No |
| **D** Playwright `CONTENT_API_URL` default for SEO e2e | `apps/user` test config | With A |

**Migrations:** **Not required** for release A.

---

## Phase 13 — Engineering classification

| Release | Status |
| --- | --- |
| Frontend 404 hardening | **READY FOR OWNER DEPLOYMENT APPROVAL** |
| Backend import command | **CONDITIONAL** (data audit on VPS) |
| Article publish | **BLOCKED** (owner) |

### Git commits (this branch)

_To be filled at push: see `git log` on `feat/content-seo-production-readiness`._

---

## References

- [`MYSALOON_UNIFIED_PRODUCTION_DEPLOYMENT_REPORT.md`](MYSALOON_UNIFIED_PRODUCTION_DEPLOYMENT_REPORT.md)
- [`MYSALOON_ORGANIC_GROWTH_CONTENT_LAUNCH_REPORT.md`](MYSALOON_ORGANIC_GROWTH_CONTENT_LAUNCH_REPORT.md)
- [`SEO_PHASE1_CONTENT_REPORT.md`](SEO_PHASE1_CONTENT_REPORT.md)
- [`backend/content_seo/phase1_articles.py`](../backend/content_seo/phase1_articles.py)