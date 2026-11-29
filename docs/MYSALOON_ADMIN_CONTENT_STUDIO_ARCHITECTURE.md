# MySaloon Admin Content Studio — Architecture

**Branch:** `feat/admin-content-studio-p0` (from `main` @ `7c22e117`)  
**Status:** P0 implementation on isolated branch — **not merged, not deployed**  
**Date:** 2026-11-29

## Mission

Integrated editorial CMS inside `apps/admin` backed by existing `content_seo.SeoArticle` records. Administrators manage draft → review → approve → publish/unpublish without Cursor, shell deploys, or Django admin for routine work.

## Capability inventory (evidence-backed)

| Area | State | Evidence |
| --- | --- | --- |
| Public content API (`GET /api/v1/content/articles/`) | **IMPLEMENTED** | `backend/content_seo/views.py` |
| Phase 1 articles (3 slugs × UZ/RU/EN, all draft) | **IMPLEMENTED** | `backend/content_seo/phase1_articles.py`, `docs/SEO_PHASE1_CONTENT_REPORT.md` |
| User article UI (markdown) | **IMPLEMENTED** | `apps/user/src/components/guides/GuideArticleView.tsx` |
| International hreflang / sitemap | **IMPLEMENTED** | Published locales only; draft 404 |
| Django `SeoArticleAdmin` | **PARTIAL** | CRUD in `/django-admin/` only |
| Admin SPA auth (`IsAdmin` + JWT) | **IMPLEMENTED** | `backend/accounts/admin_auth.py`, `apps/admin/src/routes/admin.tsx` |
| Admin audit log | **IMPLEMENTED** | `control_panel.AuditLog`, `_audit()` pattern |
| AI providers & token usage (Morf) | **IMPLEMENTED** | `backend/ai/views.py`, `/admin/morph-ai/budget/` |
| Admin Content Studio UI | **MISSING → P0 ADDED** | This branch |
| AI editorial review / generation | **MISSING (P1)** | — |
| Search Console / GA4 dashboards | **MISSING (P2)** | Empty states in admin routes |
| Scheduled publish worker | **MISSING (P2 ADR)** | `scheduled_publish_at` stored; no job runner |
| Celery / RQ / cron in repo | **NOT FOUND** | Grep: no reliable background scheduler |

## Data model (reuse + extensions)

**Unchanged identity:** `slug` + `locale` unique (`SeoArticle`). Phase 1 records are **not** duplicated.

**Migration `0006_content_studio_workflow`:**

| Field / model | Purpose |
| --- | --- |
| `workflow_status` | `draft` → `in_review` → `approved` → `scheduled` → `archived` |
| `scheduled_publish_at` | Human-approved schedule metadata (execution P2) |
| `content_revision` | Optimistic concurrency for editor saves |
| `ai_review_status` | Placeholder for P1 (`none` / `pending` / `completed`) |
| `SeoArticleRevision` | JSON snapshots + restore (excludes live `status`/`published_at` on restore) |

Markdown body format unchanged (same as public renderer).

## Admin API map (`/api/v1/admin/content/`)

All endpoints: `IsAdmin`, `AdminJWTAuthentication`.

| Method | Path | Role |
| --- | --- | --- |
| GET | `overview/` | DB-derived dashboard metrics |
| GET | `articles/` | Slug-grouped table (pagination, filters) |
| POST | `articles/create/` | New locale row |
| GET/PATCH | `articles/<uuid>/` | Read / save with revision conflict |
| POST | `articles/<uuid>/workflow/` | `submit_review`, `approve`, `archive`, `schedule`, `cancel_schedule` |
| POST | `articles/<uuid>/publish/` | Human publish after approve + SEO errors = 0 |
| POST | `articles/<uuid>/unpublish/` | Safe unpublish (draft + clear `published_at`) |
| POST | `articles/<uuid>/duplicate/` | Clone locale row |
| GET | `articles/<uuid>/revisions/` | History |
| POST | `articles/<uuid>/revisions/<uuid>/restore/` | Restore content fields |
| GET | `articles/<uuid>/seo/` | Deterministic SEO checks |
| GET | `articles/<uuid>/preview/` | Admin-only draft payload |
| GET | `topics/<slug>/locales/` | Translation studio data |

Public `CONTENT_DRAFT_PREVIEW` remains **off** in production.

## Admin SPA routes

| Route | Module |
| --- | --- |
| `/admin/content` | Overview KPIs + recent updates |
| `/admin/content/articles` | Grouped article table |
| `/admin/content/articles/$articleId` | Markdown editor, workflow, SEO panel, revisions |
| `/admin/content/translations` | Topics missing locales |
| `/admin/content/translations/$slug` | Side-by-side locale cards |
| `/admin/content/calendar` | Scheduled list (no grid P2) |
| `/admin/content/seo-analytics` | Disconnected empty state (P2) |

Navigation: **Content Studio** section in `AdminShell.tsx` (existing sidebar tokens).

## Content lifecycle

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> in_review: submit_review
  in_review --> approved: approve
  approved --> scheduled: schedule (sets scheduled_publish_at)
  scheduled --> approved: cancel_schedule
  approved --> published: publish (status=published)
  published --> draft: unpublish
  draft --> archived: archive
```

AI cannot call `publish`. Publish requires `workflow_status` in (`approved`, `scheduled`) and zero SEO **errors**.

## Deterministic SEO analyzer

`backend/content_seo/seo_validation.py` — separate from future AI recommendations.

Checks include: title/meta, cover ALT, markdown image ALT, heading structure, duplicate slug/locale, related slug existence, `Hairstyle.style_id` validation, CTA hints, hreflang gaps (recommendation), structured data **not_checked**.

Severity: `error` | `warning` | `recommendation` | `not_checked`. No proprietary “Google score”.

## Permissions

Reuses single admin auth. All publishing and draft read paths are server-side gated. Sensitive actions write `AuditLog` with `target_type=seo_article`.

Fine-grained capability matrix (future): same `IsAdmin` today; P1 can split content roles without second auth system.

## Analytics integration (target)

| Source | P | Notes |
| --- | --- | --- |
| Product events (`blog_article_view`, `tryon_cta_click`, …) | P2 | `backend/analytics/constants.py` |
| GA4 Data API | P2 | Backend proxy only; no secrets in frontend |
| Search Console API | P2 | OAuth service account / least privilege |
| Admin SEO dashboard | P2 | Empty until connected |

## Security

- Markdown sanitize on save (`sanitize_article_markdown`)
- Revision conflict HTTP 409
- Publish confirmation in UI
- Audit on publish/unpublish/edit/workflow
- No production draft preview flag

## Public SEO integration

On publish/unpublish, existing public API and user app routes behave as today (404 for drafts). Cache invalidation follows existing deployment process — **no deploy required** for routine publish once API+migration are live.

## Screenshots

Public Phase 1 draft previews (existing assets): `docs/content-seo-previews/README.md` (UZ/RU/EN × 3 slugs). Admin Studio screenshots: capture after owner runs `apps/admin` against staging with migration `0006` applied.