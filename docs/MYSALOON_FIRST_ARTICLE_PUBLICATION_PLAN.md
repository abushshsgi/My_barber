# MySaloon — first article publication plan

**Date:** 2026-11-28  
**Branch:** `feat/content-seo-production-readiness`  
**Policy:** Owner must approve each publish action. Agents do **not** publish on production.

---

## Prerequisites (owner)

1. Confirm VPS: `python manage.py showmigrations content_seo` → **0005** applied.
2. Optional data check: `python manage.py import_phase1_content --dry-run`  
   - `create=0` → **no import**  
   - `create>0` → owner-approved `import_phase1_content` (no dry-run).
3. Deploy **frontend** branch with guide **404/noindex** fix (recommended before publish).
4. **Do not** set `CONTENT_DRAFT_PREVIEW` on production.
5. GSC property + sitemap submit (main index OK before articles).

---

## Per-article plan

### 1. `virtual-soch-turmagini-sinab-korish`

| Field | Value |
| --- | --- |
| Locales in repo | uz, ru, en (full copy) |
| Category | morf-ai |
| DB status (expected) | **draft** all locales |
| Editorial | **READY FOR OWNER PUBLICATION APPROVAL** |
| Import | Skip if migration seed present |
| Hero | `french-crop.webp` (768×1024) — on CDN |
| SEO validation | After publish: inspect `/guides/...`, `/ru/guides/...`, `/en/guides/...` |
| CTA | `/ai-style` → `tryon_cta_click` |
| **Proposed order** | **#1** (UZ pilot first recommended) |

### 2. `textured-crop-soch-turmagi`

| Field | Value |
| --- | --- |
| Locales | uz, ru, en |
| Category | styles |
| DB status | **draft** |
| Editorial | **READY FOR OWNER PUBLICATION APPROVAL** |
| Hero | `textured-crop.webp` |
| CTA | `/explore/men-textured-crop/try` |
| **Proposed order** | **#2** (after try-on guide UZ validated in GSC) |

### 3. `shampun-tarkibini-tekshirish`

| Field | Value |
| --- | --- |
| Locales | uz, ru, en |
| Category | hair-advisor |
| DB status | **draft** |
| Editorial | **READY FOR OWNER PUBLICATION APPROVAL** — extra legal read on EU/CosIng cites |
| Hero | `care-card-scan.jpg` |
| CTA | `/ai-style/care/ingredient` → `scan_cta_click` |
| **Proposed order** | **#3** |

---

## Publication procedure (Django admin)

**One locale at a time** (recommended pilot):

1. Admin → **Seo articles** → filter `slug` + `locale`.
2. Review title, body, sources, CTA fields.
3. Set `status` = **published**.
4. Set `published_at` = now (UTC).
5. Save **only that row** (does not publish sibling locales).
6. Verify:
   - `GET /api/v1/content/articles/{slug}/?locale=...` → **200**
   - `GET /api/v1/content/articles/?locale=...` includes card
   - Page **HTTP 200**, correct title, canonical, hreflang for **published** locales only
   - New URL in `sitemap-blog.xml`
7. GSC → URL Inspection → Request indexing (optional).

**Multi-locale cluster:** Repeat for ru/en when copy approved; hreflang appears as each locale goes live.

---

## Dry-run / staging checklist

```bash
# On VPS or staging (owner shell)
python manage.py import_phase1_content --dry-run

# Isolated QA only (never production):
export CONTENT_DRAFT_PREVIEW=true   # Django
export CONTENT_DRAFT_PREVIEW=1      # user Nitro/SSR
# Visit /guides/{slug}?preview=1 → 200, noindex, no-store
```

---

## Rollback / unpublish

1. Admin → set `status` = **draft**, `published_at` = **empty**.
2. Confirm API **404** for public visitors.
3. Confirm `sitemap-blog` drops URL (may take sitemap generator cycle).
4. After frontend 404 fix deploy: confirm guide URL returns **404 + noindex** when unpublished.
5. GSC: optional “Remove outdated URL” if briefly indexed.

---

## Classification summary

| Article | Publication status |
| --- | --- |
| `virtual-soch-turmagini-sinab-korish` | **BLOCKED** until owner publish |
| `textured-crop-soch-turmagi` | **BLOCKED** |
| `shampun-tarkibini-tekshirish` | **BLOCKED** |

| Engineering | Status |
| --- | --- |
| Frontend 404 fix | **READY FOR OWNER DEPLOYMENT APPROVAL** |
| Backend import | **CONDITIONAL** on dry-run |
| DB migrate | **Not required** if 0005 already applied |

---

## Post-publish monitoring (owner)

- GSC performance + coverage (no metrics claimed in engineering docs).
- First-party funnel: `organic_landing_view` → `blog_article_view` → CTA events.
- No change to Explore 62-model sitemap count.