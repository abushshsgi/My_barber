# MySaloon — Content SEO final deployment report

**Date:** 2026-11-29  
**Engineering verdict:** **SUCCESS**  
**Scope:** GET/HEAD status parity patch (frontend-only). No publication.

---

## Production SHAs

| Layer | Previous | Current |
| --- | --- | --- |
| Frontend Git | `5cb8ec38` | **`7c22e117`** |
| Backend Git | `3caad448` | **`3caad448`** (unchanged) |
| `version.json` buildId | `5cb8ec3` | **`7c22e11`** |
| `deployed-sha` | `5cb8ec38…` | **`7c22e117…`** |

**Patch commit:** `7c22e117` — `fix(user): align guide HTTP HEAD status with GET for SEO injection`

---

## Task 1 — Final patch audit

| Criterion | Result |
| --- | --- |
| Diff limited to `server.ts`, `seo.spec.ts`, parity doc | ✓ |
| GET behavior unchanged (still runs morph/lang after inject) | ✓ |
| HEAD runs `injectSeoIntoHtml`, returns **null body** | ✓ |
| Unpublished/unknown → 404 both methods | ✓ (live) |
| `probeGuideArticle` unavailable → no false 404 | ✓ (unchanged logic) |
| Cache-Control / noindex on 404 guides | ✓ (`private, no-store` + noindex on GET) |
| No backend / DB / nginx edits in this deploy | ✓ |

---

## Task 2 — Backup and deploy

| Item | Value |
| --- | --- |
| Backup dir | `/var/lib/mysaloon/backups/release-20261129-143119` |
| Pre-deploy FE SHA in backup | `5cb8ec38` (via `frontend-git-sha.txt`) |
| `user-dist.tar.gz` | ~36 MB |
| `content_seo_migrations.txt` | present |
| Procedure | `pre-release-backup.sh` → `git pull` → `deploy-frontends.sh user` |

**Rollback (not executed):** restore `user-dist.tar.gz` from backup, restart `mysaloon-user`. No DB rollback.

---

## Task 3 — Live GET/HEAD verification

Measured **2026-11-29** against `https://mysaloon.uz`.

| Path | GET | HEAD |
| --- | ---: | ---: |
| `/` | 200 | 200 |
| `/explore`, `/en/explore`, `/ru/explore` | 200 | 200 |
| `/guides`, `/en/guides`, `/ru/guides` | 200 | 200 |
| 3× priority slugs (uz/ru/en) | 404 | **404** |
| `/guides/nonexistent-guide-slug-xyz` | 404 | 404 |

**HEAD body:** `size_download` **0** on unpublished guide sample.

**GET** draft URL: **noindex** present in HTML.

| Other checks | Result |
| --- | --- |
| `api.mysaloon.uz/health/` | ok |
| Hairstyles | **62** |
| Public articles API | `[]` |
| Blog sitemap | unchanged (0 published) |

---

## Task 4 — Regression (pre-deploy local)

| Suite | Result |
| --- | --- |
| `npm run build` (user) | PASS |
| Playwright `seo.spec.ts` (8) | PASS |
| Vitest `guide-seo.probe.test.ts` (5) | PASS |

Scanner / full UI polish / TS baseline: not re-run this pass (no code overlap).

---

## Owner editorial package (not regenerated)

Complete texts, metadata, CTAs, and references are in:

- **[`MYSALOON_FIRST_ARTICLE_OWNER_REVIEW.md`](MYSALOON_FIRST_ARTICLE_OWNER_REVIEW.md)** — all **9** locale bodies in full (not summaries).
- **[`content-seo-previews/`](content-seo-previews/)** — **27** responsive screenshots (390 / 768 / 1440).
- **[`MYSALOON_FIRST_ARTICLE_PUBLICATION_PLAN.md`](MYSALOON_FIRST_ARTICLE_PUBLICATION_PLAN.md)** — publish/unpublish steps.
- **[`MYSALOON_CONTENT_SEO_FRONTEND_DEPLOYMENT_REPORT.md`](MYSALOON_CONTENT_SEO_FRONTEND_DEPLOYMENT_REPORT.md)** — nine-row DB matrix (VPS audit 2026-11-28).

**DB audit status:** Complete — all nine priority rows exist as **draft** on production; no re-audit this pass.

---

## First publication batch (ready, not executed)

**Batch 1:** `virtual-soch-turmagini-sinab-korish` — **uz**, then **ru**, then **en** after owner approval.

| Locale | Production record | Status | CTA |
| --- | --- | --- | --- |
| uz | exists, draft | READY FOR OWNER PUBLICATION APPROVAL | `/ai-style` |
| ru | exists, draft | READY | `/ai-style` |
| en | exists, draft | READY | `/ai-style` |

**Action when approved:** Django admin → `status=published`, set `published_at` per locale only. Verify GET/HEAD **200** + hreflang for published locales. Resubmit sitemap / GSC URL inspection.

**Do not** enable `CONTENT_DRAFT_PREVIEW` on production.

---

## Editorial verdict (unchanged)

| Article | Verdict |
| --- | --- |
| `virtual-soch-turmagini-sinab-korish` | READY FOR OWNER PUBLICATION APPROVAL |
| `textured-crop-soch-turmagi` | READY (batch 2) |
| `shampun-tarkibini-tekshirish` | READY (batch 3) |

**Publication:** **BLOCKED** until explicit owner approval.

---

## References

- [`GUIDE_HTTP_HEAD_STATUS_PARITY.md`](GUIDE_HTTP_HEAD_STATUS_PARITY.md)
- Root cause: HEAD skipped `injectSeoIntoHtml` in `apps/user/src/server.ts` (fixed in `7c22e117`).