# MySaloon Content Studio — Implementation Report (P0)

**Date:** 2026-11-29  
**Branch:** `feat/admin-content-studio-p0`  
**Production:** not deployed; migrations **not** applied to production (per restrictions)

## Executive summary

P0 delivers a **backend-first** Content Studio vertical slice: domain services, persisted SEO validation runs, admin REST API, and integrated admin SPA (overview, table, editor, translation views). All business state lives in PostgreSQL via Django — not in browser storage.

Nine Phase 1 draft locale records are **integrated, not duplicated or published**.

## Evidence matrix

| Feature | Backend | DB | API | Frontend | Tests |
| --- | --- | --- | --- | --- | --- |
| Overview metrics | `selectors/content_overview.py` | `SeoArticle` counts | `GET overview/` | `admin.content.index` | `test_overview_*` |
| Article table | `selectors/article_groups.py` | slug groups | `GET articles/` | `admin.content.articles` | — |
| Editor save | `services/article_service.py` | row + revision | `PATCH articles/<id>/` | editor + autosave hook | `test_patch_persists_revision_*` |
| Workflow | `article_service.apply_workflow_action` | `workflow_status` | `POST .../workflow/` | editor buttons | `test_reject_workflow_*` |
| Publish/unpublish | `publish_article` / `unpublish_article` | `status`, `published_at` | POST publish/unpublish | editor | `test_publish_*`, `test_unpublish` |
| SEO validation | `seo_validation.py` | optional runs | GET seo, POST seo/run | SEO panel | `test_seo_run_*`, service tests |
| Revisions | `revision_service.py` | `SeoArticleRevision` | GET/POST restore | editor list | service tests |
| Audit | `audit.py` | `AuditLog` | all mutating routes | — | manual verify |
| Translations | slug+locale model | same table | `topics/<slug>/locales/` | translation routes | — |

## Git

| Item | Value |
| --- | --- |
| Branch | `feat/admin-content-studio-p0` |
| Base | `7c22e117` |
| Commit | uncommitted at report time (owner may request commit) |

## Migrations (staging-only until approved)

1. `0006_content_studio_workflow` — workflow, revisions  
2. `0007_seo_validation_runs` — persisted SEO runs

## Test results

```powershell
cd backend
$env:MYSALOON_FORCE_SQLITE_TESTS="1"
python manage.py test content_seo
# → 16 passed (public + admin + services)
```

```powershell
cd apps/admin
npm run build
# → success
```

### Persistence verification (API-level)

| Step | Test |
| --- | --- |
| PATCH with `expected_revision` | Row + `SeoArticleRevision` row created |
| POST `seo/run/` | `SeoValidationRun` + issues in DB |
| Publish after approve | `status=published` in DB; public GET 200 with new client |

Browser refresh / second device: ensured by server persistence (manual E2E on staging recommended).

## Frontend save states

`use-article-save-state.ts`: dirty → debounced PATCH (1.5s) → `saved` only after **200** from API; `conflict` on revision mismatch; `beforeunload` when dirty.

**No** localStorage for article content.

## Screenshots

- Phase 1 public draft previews: `docs/content-seo-previews/`
- Admin Studio: capture after local/staging login (not bundled in repo)

## Performance

- Article list returns grouped metadata (no `content` in list).
- Overview SEO issue scan iterates articles (acceptable at Phase 1 scale; optimize with cached runs in P1).
- Use `prefetch_related` on validation run lists.

## Rollback plan

1. Revert admin + backend deploy artifacts.
2. **Do not** roll back migrations if any locale row gained new revisions in prod (unlikely — prod not touched).
3. If migrations applied on staging only: reverse `0007` then `0006` on staging DB if no dependent data.

## Blockers

| Blocker | Owner |
| --- | --- |
| Staging migration apply | Ops after review |
| Scheduler for `scheduled_publish_at` | P2 ADR |
| GSC/GA4 credentials | P2 |
| Paid AI in dev/staging | Explicit approval before P1 |
| Playwright E2E for admin content | Recommended next QA step |

## Next phases

- **P1:** `AIReviewRun`, async jobs (if worker ADR approved), translation/generation APIs  
- **P2:** GSC/GA4 snapshots, SEO analytics UI with real data  
- **P3:** Media library, full calendar, monitoring  

---

**Stop:** Owner review before merge, production migration, or P1 start.