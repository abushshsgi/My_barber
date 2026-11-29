# MySaloon Content Studio — Full-Stack Architecture

**Branch:** `feat/admin-content-studio-p0`  
**Base:** `main` @ `7c22e117`  
**Status:** P0 vertical slice — backend source of truth + integrated admin UI — **not production-deployed**

## Principle

PostgreSQL (via Django) is the **single source of truth** for articles, revisions, workflow, and persisted SEO validation runs. The admin SPA uses TanStack Query as **non-authoritative cache** only (no localStorage persistence of business data).

## Monorepo map

| Layer | Location |
| --- | --- |
| Domain models | `backend/content_seo/models.py` |
| Business services | `backend/content_seo/services/` |
| Read selectors | `backend/content_seo/selectors/` |
| Deterministic SEO rules | `backend/content_seo/seo_validation.py` |
| Admin API | `backend/content_seo/admin_views.py` → `/api/v1/admin/content/` |
| Public API | `backend/content_seo/views.py` → `/api/v1/content/` |
| Admin UI | `apps/admin/src/routes/admin.content.*` |
| Public guides | `apps/user` (unchanged contract) |

## Capability audit (2026-11-29)

| Capability | State |
| --- | --- |
| `SeoArticle` slug×locale (Phase 1 × 9 rows) | **Implemented** — preserved |
| Public list/detail + draft 404 | **Implemented** |
| Admin JWT + `IsAdmin` | **Implemented** — reused |
| `AuditLog` | **Implemented** — `content_seo.audit` |
| Morf AI usage/budget | **Implemented** — not wired to content P0 |
| Celery/RQ scheduler | **Missing** — schedule metadata only |
| GSC / GA4 | **Missing (P2)** — honest disconnected UI |
| AI review/generation jobs | **Missing (P1)** — `ai_review_status` placeholder |
| Content Studio admin module | **P0 implemented this branch** |

## Layered backend design

```
admin_views (thin HTTP)
    → services/article_service.py      (mutations, workflow, publish)
    → services/revision_service.py     (snapshots, restore)
    → services/seo_validation_service.py (persisted runs)
    → selectors/*                      (overview, grouped lists)
    → seo_validation.py                (pure rules)
```

Transactions wrap multi-row writes (revision + article update; validation run + issues).

## Content lifecycle (server-enforced)

`workflow_status`: draft → in_review → approved → scheduled → published (`status`) / archived  
`reject` returns in_review → draft.

Publish requires `approved|scheduled`, zero SEO **errors**, human `POST .../publish/`.

## Frontend module

- Routes under `/admin/content`
- API client: `apps/admin/src/lib/admin-api.ts`
- Editor autosave: `features/content-studio/use-article-save-state.ts` (debounced PATCH, states: dirty/saving/saved/error/conflict)
- Query keys: `["admin", "content", ...]` — invalidated after mutations

## AI architecture (P1 target)

All provider calls remain **server-side**; reuse `backend/ai` abstractions. Planned models: `AIReviewRun`, `AIReviewIssue` (not in P0).

## Analytics architecture (P2 target)

- GSC + GA4: Django service + `IntegrationSyncState` (not created in P0)
- Product events: existing `analytics` app — article-level funnels computed server-side later

## Publishing integration

No frontend deploy on publish. Updates `SeoArticle.status` + `published_at`; public API and sitemap logic unchanged (published filter).

## Phase scope

| Phase | Scope |
| --- | --- |
| **P0 (this branch)** | CMS lifecycle, revisions, SEO validation persistence, admin UI |
| P1 | AI ops + job rows |
| P2 | GSC, GA4, conversion dashboards |
| P3 | Calendar worker, media library expansion |

## Related docs

- `MYSALOON_CONTENT_STUDIO_DATABASE_SCHEMA.md`
- `MYSALOON_CONTENT_STUDIO_API_CONTRACT.md`
- `MYSALOON_CONTENT_STUDIO_SECURITY_REPORT.md`
- `MYSALOON_CONTENT_STUDIO_IMPLEMENTATION_REPORT.md`