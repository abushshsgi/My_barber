# MySaloon — Content SEO frontend deployment report (Release A)

**Date:** 2026-11-28  
**Engineering verdict:** **SUCCESS**  
**Mission:** Article HTTP status correction (frontend-only) + production inventory + owner editorial package.

---

## Deployed versions

| Layer | Before | After |
| --- | --- | --- |
| Frontend Git (`/opt/mysaloon/Mybarber`) | `77aba739` | **`5cb8ec38`** |
| Backend Git (`/var/www/mysaloon/source`) | `3caad448` | **`3caad448`** (unchanged) |
| `version.json` buildId | `77aba73` | **`5cb8ec3`** |
| `deployed-sha` (frontend) | `77aba739…` | **`5cb8ec38…`** |

**Main commit:** `5cb8ec38` — `release(user): return HTTP 404 for unpublished guide slugs`

---

## Phase 1 — Production database audit (read-only VPS)

### Migrations (`showmigrations content_seo`)

```
[X] 0001_initial
[X] 0002_seed_seo_article_drafts
[X] 0003_article_editorial_fields
[X] 0004_phase1_article_copy
[X] 0005_phase1_locale_editorial
```

### Article locale matrix (priority slugs)

| Slug | Locale | Exists | Status | Content | Translation | Hero | Action |
| --- | --- | --- | --- | --- | --- | --- | --- |
| virtual-soch-turmagini-sinab-korish | uz | Yes | draft | complete (3106 chars) | complete | yes | Owner publish when approved |
| virtual-soch-turmagini-sinab-korish | ru | Yes | draft | complete (2442) | complete | yes | Same |
| virtual-soch-turmagini-sinab-korish | en | Yes | draft | complete (2603) | complete | yes | Same |
| textured-crop-soch-turmagi | uz | Yes | draft | complete (3089) | complete | yes | Same |
| textured-crop-soch-turmagi | ru | Yes | draft | complete (2836) | complete | yes | Same |
| textured-crop-soch-turmagi | en | Yes | draft | complete (2930) | complete | yes | Same |
| shampun-tarkibini-tekshirish | uz | Yes | draft | complete (3526) | complete | yes | Same |
| shampun-tarkibini-tekshirish | ru | Yes | draft | complete (3001) | complete | yes | Same |
| shampun-tarkibini-tekshirish | en | Yes | draft | complete (3226) | complete | yes | Same |

**Totals:** 24 articles in DB, **24 draft**, **0 published** (includes legacy draft slugs from 0002).

**Public API:** still **0** published — consistent with draft-only rows.

**Conclusion:** Prior “missing seed” hypothesis **rejected**. Public 404 was **draft filtering**, not absent migrations.

---

## Phase 2 — Frontend-only Release A scope

**Included (apps/user only):**

- `probeGuideArticle()` + `guideNotFoundHead()`
- Nitro `injectSeoIntoHtml` → HTTP **404**, noindex, `Cache-Control: private, no-store`
- Guide route loaders → `notFound()`
- Vitest `guide-seo.probe.test.ts`
- Playwright SEO 404 case + optional screenshot harness
- Owner review doc + 27 preview PNGs

**Excluded:** `import_phase1_content`, backend tests, migrations, publication.

---

## Phase 3 — HTTP status QA

| Case | Local Nitro `:3010` + prod API | Production after deploy |
| --- | --- | --- |
| `/explore` | 200 | **200** |
| Unpublished priority slug | **404** + noindex | **404** + noindex |
| Unknown slug | **404** | **404** |
| API unavailable | not forced to 404 (unavailable path) | not tested live |

**Note:** Use **GET** for status; some HEAD paths may differ behind proxy.

**Draft preview (isolated only):** `127.0.0.1:8002` + `CONTENT_DRAFT_PREVIEW` — preview API **200**, pages **noindex** (not deployed to production).

---

## Phase 4 — Editorial previews

- **27/27** screenshots in [`docs/content-seo-previews/`](content-seo-previews/)
- Isolated API port **8002** (8001 was already bound locally; production **8000** not touched)
- See [`content-seo-previews/README.md`](content-seo-previews/README.md)

---

## Phase 5 — Owner review package

Full text: [`MYSALOON_FIRST_ARTICLE_OWNER_REVIEW.md`](MYSALOON_FIRST_ARTICLE_OWNER_REVIEW.md)

| Article | uz | ru | en |
| --- | --- | --- | --- |
| virtual-soch-turmagini-sinab-korish | READY FOR OWNER PUBLICATION APPROVAL | READY | READY |
| textured-crop-soch-turmagi | READY | READY | READY |
| shampun-tarkibini-tekshirish | READY | READY | READY |

---

## Phase 6 — Backend Release B decision

**Not required.** All nine locale rows exist with complete body copy and heroes. **Keep backend at `3caad448`.**

---

## Phase 7 — Regression (this mission)

| Check | Result |
| --- | --- |
| `npm run build` (user) | PASS |
| Vitest probe (5) | PASS |
| Playwright `seo.spec.ts` (6) | PASS |
| Playwright article screenshots (27) | PASS (isolated) |
| Django `content_seo` (prior branch) | 7/7 PASS |
| Full scanner / UI polish / TS baseline | Not re-run entire matrix this pass |
| Hairstyles API | **62** models |

---

## Phase 8 — Backup

**Directory:** `/var/lib/mysaloon/backups/release-20261128-205336`

Includes: `user-dist.tar.gz` (~36M), `content_seo_dumpdata.json`, `content_seo_migrations.txt`, frontend/backend git SHAs, `version.json`.

**Rollback (frontend only):** restore tarball from backup dir, restart `mysaloon-user`, reset `deployed-sha` — **no DB restore**.

---

## Phase 9 — Deployment

1. Merged `feat/content-seo-frontend-release-a` → `main` @ `5cb8ec38`
2. VPS `pre-release-backup.sh`
3. `git pull` + `deploy-frontends.sh user` (~62s build)
4. Backend service **not** restarted; **no migrations**

---

## Phase 10 — Live verification (2026-11-28 post-deploy)

| URL | HTTP |
| --- | --- |
| `/`, `/explore`, `/en/explore`, `/ru/explore` | 200 |
| `/guides`, `/en/guides`, `/ru/guides` | 200 |
| 3× priority unpublished slugs | **404** |
| `/guides/nonexistent-guide-slug-xyz` | **404** |
| `api.mysaloon.uz/health/` | 200 ok |
| `sitemap-blog.xml` loc count | **0** |
| Public articles list | `[]` |

International Explore SEO and 62-model catalog **unchanged**.

---

## Phase 11 — Controlled publication plan (not executed)

| Batch | Slug | Locales | Action |
| --- | --- | --- | --- |
| 1 | virtual-soch-turmagini-sinab-korish | uz → ru → en | Django admin publish per locale after owner sign-off |
| 2 | textured-crop-soch-turmagi | uz → ru → en | Same |
| 3 | shampun-tarkibini-tekshirish | uz → ru → en | Same (+ legal read on sources) |

**Unpublish:** set `draft`, clear `published_at`; confirm public **404** and sitemap exclusion.

**Do not** enable `CONTENT_DRAFT_PREVIEW` on production.

---

## Remaining blockers

1. **Owner publication approval** for all nine locale rows.
2. **GSC** property verification (owner).
3. Optional: full Playwright scanner/UI regression pass (not blocking this release).

---

## Editorial verdict summary

All three articles: **READY FOR OWNER PUBLICATION APPROVAL** (no silent copy edits).

**Publication:** **BLOCKED** until explicit owner action.