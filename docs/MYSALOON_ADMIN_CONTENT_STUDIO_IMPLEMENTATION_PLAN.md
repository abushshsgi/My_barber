# MySaloon Admin Content Studio — Implementation Plan

**Branch:** `feat/admin-content-studio-p0`  
**Baseline:** `main` @ `7c22e117` (HEAD parity candidate; production frontend noted at `5cb8ec38` in specs)

## Phase 0 — Audit (completed)

- Repository inspected: `apps/admin`, `backend/content_seo`, analytics, AI budget, audit log.
- Reports read: `SEO_PHASE1_CONTENT_REPORT.md`, `MYSALOON_CONTENT_SEO_FRONTEND_DEPLOYMENT_REPORT.md`, `MYSALOON_INTERNATIONAL_SEO_FINAL_QA_REPORT.md`, `MYSALOON_FIRST_ARTICLE_OWNER_REVIEW.md`.
- Nine Phase 1 locale rows: **reuse only** (migrations `0004`–`0005`); no reimport.

## P0 — Delivered on branch (owner review)

| Requirement | Status | Notes |
| --- | --- | --- |
| Article management table | Done | Slug-grouped, filters, pagination |
| Article editor | Done | Markdown, metadata, CTA, conflict revision |
| Translation management | Done | Per-slug locale view; missing locale list |
| Draft preview | Done | Admin preview API; public preview still gated |
| Editorial approval | Done | Workflow actions |
| Publish / unpublish | Done | SEO error gate + confirmation |
| Revision history | Done | Snapshot + restore |
| Deterministic SEO validation | Done | `seo_validation.py` |
| Dashboard metrics | Done | Real DB counts |
| Audit logging | Done | `AuditLog` integration |

### Migrations

- `content_seo.0006_content_studio_workflow` — apply on staging before admin deploy.

### Tests (local)

```text
MYSALOON_FORCE_SQLITE_TESTS=1 python manage.py test content_seo.admin_tests content_seo.tests
→ 10 passed
```

`apps/admin` production `vite build` — success (routes in `routeTree.gen.ts`).

### Git

- Work lives on `feat/admin-content-studio-p0` (uncommitted at delivery — owner may request commit).
- **Do not merge to `main` or deploy production** until review.

## P1 — Next (after P0 sign-off)

| Item | Approach |
| --- | --- |
| AI editorial review | Structured JSON schema; advisory only; mock in tests |
| AI translation / draft generation | Reuse Morf AI billing/limits; drafts only |
| AI usage per content operation | Extend existing AI usage models |
| Internal linking suggestions | Parse public routes + `Hairstyle.style_id` |
| Fact-check assistance | Source attach; no fabricated citations |
| Rich editor UX | Optional split preview using same markdown parser as user app |

## P2 — Growth & scheduling

| Item | Approach |
| --- | --- |
| Scheduled publish execution | **ADR required** — no Celery/RQ found; options: `django-crontab` on VPS, Railway cron, or management command + systemd timer |
| Content calendar UI | Full calendar component |
| Search Console | OAuth + backend sync job |
| GA4 | Service account / OAuth + Data API proxy |
| Conversion funnel dashboard | Join `blog_article_view` → product events |
| Keyword intelligence | GSC queries only; “NOT MEASURED” for unavailable metrics |
| Media library | S3/public assets only — exclude user selfies |

## Deployment requirements (when approved)

1. Apply migration `0006` on PostgreSQL (Railway/VPS).
2. Deploy backend with new URL include (`admin/content/`).
3. Deploy `apps/admin` build only (not user app unless unrelated changes).
4. Verify: admin login → Content Studio overview counts ≈ 3 topics / 9 locale rows on prod data.
5. Confirm Phase 1 articles remain `draft`; public API still 404.
6. Run: `content_seo` tests, admin build, spot-check publish on **staging** only.

## Blockers

| Blocker | Owner action |
| --- | --- |
| No job runner for `scheduled_publish_at` | Choose scheduler ADR (P2) |
| GSC / GA4 credentials | Provide OAuth/service account |
| Paid AI during dev | Explicit approval before P1 integration tests |
| Local Neon DB auth failed | Use `MYSALOON_FORCE_SQLITE_TESTS` for CI/local Django tests |

## Out of scope (per spec)

- Production deploy, merge to `main`, publishing Phase 1 articles.
- Duplicate `SeoArticle` seeding.
- Changes to Scanner / Morf pipelines unrelated to content admin.