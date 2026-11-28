# MySaloon — International Explore SEO production deployment

**Date:** 2026-11-28  
**Final verdict:** **SUCCESS** (frontend-only; backend unchanged)  
**Owner authorization:** International SEO release + minimal `html lang` patch (this pass)

---

## Release SHAs

| Surface | Before | After | Notes |
| --- | --- | --- | --- |
| **User frontend (VPS)** | `3caad448` (`buildId` `3caad44`) | **`77aba739`** (`buildId` **`77aba73`**) | `git merge` on `main` |
| **Django backend (VPS)** | `3caad448` | **`3caad448`** (unchanged) | No backend deploy, no migrations |
| **Lang patch commit** | — | `25f29c74` | Merged via `77aba739` |
| **SEO implementation** | — | `e0b5b309` | `/en/explore`, `/ru/explore`, prerender, hreflang |

Merge commit message: `release: enable international Explore SEO for UZ RU EN`

---

## Phase 1 — HTML language patch

**Approach:** Nitro pipeline only — `applyDocumentLangToHtml()` in `seo/html-utils.ts`, called from `server.ts` using `parseLocaleFromPath(pathname)` (URL prefix, no cookies, no shared HTML cache).

| Path | Initial `<html lang>` (production) |
| --- | --- |
| `/explore` | `uz` |
| `/en/explore` | `en` |
| `/ru/explore` | `ru` |
| `/`, `/guides` | `uz` |
| `/en/guides`, `/ru/guides` | `en` / `ru` |

No global SSR enabled. `__root.tsx` shell unchanged; server rewrites first-byte `lang` only.

---

## Phase 2 — Pre-deploy verification (local lab)

| Suite | Result |
| --- | --- |
| Production build | **PASS** (`buildId` `59665ef` pre-merge tree) |
| Vitest | **98 passed**, **3 skipped** |
| Django `content_seo` | **4/4** |
| Playwright SEO | **5/5** (incl. initial `html lang`) |
| Playwright scanner | **6/6** |
| Playwright polish | **15 passed**, **1 skipped** |
| `tsc --noEmit` | **91** errors (= baseline, **0 new**) |

### Skipped tests (not claimed as pass)

| Test | Reason | Release impact |
| --- | --- | --- |
| Vitest `first-visit-onboarding` (3× `skipIf`) | Feature flag `USER_ONBOARDING_ENABLED` off in test env | **None** — unrelated to SEO |
| Playwright `article reading width desktop` | `test.skip`: draft article preview unavailable on API | **None** — publish out of scope |
| Playwright `hair-advisor-pick` (mocked) | Permanent `test.skip` — mock-only screen | **None** — not production path |

---

## Phase 3 — Final release diff audit

`77aba739` vs `3caad448`: **frontend `apps/user` + docs only**; **zero** `backend/**` changes; **no** `routeTree.public.ts`, split-bootstrap, `PublicCatalogShell`, LCP overlay inject, or perf instrumentation.

---

## Phase 4 — Production preflight (VPS read-only)

| Check | Result |
| --- | --- |
| Deployed frontend SHA (pre-deploy) | `3caad448` |
| Backend SHA | `3caad448` |
| `mysaloon-user`, `mysaloon`, `nginx` | **active** |
| Disk `/` | **38%** used (~36 GiB free) |
| RAM available | **~2.7 GiB** |
| `https://api.mysaloon.uz/health/` | **200**, `ok: true`, Redis up |

Backend **not** restarted during this release.

---

## Phase 5 — Backup

### Prior backup (verified)

**Path:** `/var/lib/mysaloon/backups/release-20261128-181739`

- `postgres-full.dump` — **sha256 OK**, `pg_restore -l` OK  
- `user-dist.tar.gz` — readable  
- Recorded frontend/backend SHAs: `3caad448`

### Pre-release backup (this deploy)

**Path:** `/var/lib/mysaloon/backups/release-20261128-192013`

- `pre-release-backup.sh` + `pg-backup-once.sh`  
- `postgres-full.dump` — **sha256 OK**, `pg_restore -l` OK  
- `user-dist.tar.gz` (~36 MB) — pre-deploy artifact (`3caad44`)  
- `pg_dumpall --roles-only` logged a non-fatal role error on VPS; **full DB dump succeeded**

**DR limitations (unchanged):** no isolated restore drill this pass; off-site encrypted copy not verified; globals partially inventoried.

---

## Phase 6 — Git integration

- `feat/mysaloon-international-seo-release` → `main` at **`77aba739`**  
- Pushed to `origin/main`  
- CI note: `deploy-frontends-vps.yml` runs on `main` only when `VPS_*` secrets set; **deploy also executed manually over SSH** after backup.

---

## Phase 7 — Frontend deployment

**Commands (VPS):**

```text
git fetch && git checkout main && git pull --ff-only origin main  # → 77aba739
sudo bash deploy/vps/deploy-frontends.sh user
```

- Build on VPS: **~1m 11s**  
- `mysaloon-user` restarted; **admin/barber not rebuilt**  
- **No** `migrate`, **no** PostgreSQL/Redis restart  
- **Downtime:** brief Nitro restart (~**1–3 min** class; no measured hard outage)

`deployed-sha` on VPS: **`77aba7397ed5fc29324203ddf5cd10e20d1b5d26`**

---

## Phase 8 — Live production verification

**`https://mysaloon.uz/version.json`:** `buildId` **`77aba73`**

| URL | HTTP | `html lang` | hreflang links |
| --- | :---: | --- | :---: |
| `/explore` | 200 | uz | 4 |
| `/en/explore` | 200 | en | 4 |
| `/ru/explore` | 200 | ru | 4 |
| `/` | 200 | uz | 4 |
| `/guides` | 200 | uz | 4 |
| `/en/guides` | 200 | en | 4 |
| `/ru/guides` | 200 | ru | 4 |

| Check | Result |
| --- | --- |
| Backend SHA on VPS | **`3caad448`** (unchanged) |
| `https://api.mysaloon.uz/health/` | **200** |
| Hairstyles API count | **62** |
| Detail / try-on URL shape | **`/explore/{id}`** (unchanged) |
| Draft articles | Not published (unchanged policy) |

Hydration: client `ExploreRoutePage` still aligns i18n with URL locale; no mismatch observed in automated HTTP checks.

---

## Phase 9 — Live Lighthouse smoke (1 run each, mobile simulate, TLS)

Artifacts: [`docs/mysaloon-v3-qa/lighthouse-live-seo-deploy/`](mysaloon-v3-qa/lighthouse-live-seo-deploy/)

| URL | Perf | SEO | A11y | LCP ms | FCP ms | CLS | TBT ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `/explore` | 61 | 100 | 100 | 6594 | 5257 | 0 | 170 |
| `/en/explore` | 59 | 100 | 100 | 7149 | 5356 | 0 | 171 |
| `/ru/explore` | 59 | 100 | 100 | 6766 | 5471 | 0 | 190 |

**Non-regression:** live TLS paths score **SEO 100**; LCP **~6.6–7.1 s** (live edge) vs prior lab ~11 s on `:3002` — environments are **not** directly comparable. No deployment-triggered performance regression observed on live smoke.

---

## Phase 10 — Rollback

**Not required.** Rollback inventory: `release-20261128-192013/user-dist.tar.gz` + prior `3caad448` SHA.

---

## Remaining limitations

- Initial HTML still uses off-screen `seo-prerender` pattern (by design).  
- Hairstyle detail pages not localized (documented, not shipped).  
- `pg_dumpall --roles-only` warning on VPS during backup.  
- Ranking/indexing impact **not** measured from this deploy alone.

---

## References

- [`docs/MYSALOON_INTERNATIONAL_SEO_FINAL_QA_REPORT.md`](MYSALOON_INTERNATIONAL_SEO_FINAL_QA_REPORT.md)
- [`docs/MYSALOON_INTERNATIONAL_SEO_RELEASE_REPORT.md`](MYSALOON_INTERNATIONAL_SEO_RELEASE_REPORT.md)
- [`deploy/vps/deploy-frontends.sh`](../deploy/vps/deploy-frontends.sh)