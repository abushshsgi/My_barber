# MySaloon Admin Content Studio — P0 Report

**Date:** 2026-11-29  
**Branch:** `feat/admin-content-studio-p0` (from `main` @ `7c22e117`)  
**Production:** untouched — no deploy, no publish, no prod DB writes

## Summary

P0 adds an integrated **Content Studio** module to the MySaloon admin SPA and a secured **admin content API** on top of existing `SeoArticle` rows. The nine Phase 1 draft versions (3 slugs × 3 locales) remain the single source of truth; the studio reads and edits them without duplication.

## What was built

### Backend

- Extended `SeoArticle` workflow fields + `SeoArticleRevision`.
- `seo_validation.py` — deterministic technical SEO checks (`Hairstyle.style_id` aware).
- `admin_views.py` + `admin_urls.py` mounted at `/api/v1/admin/content/`.
- Audit events via `control_panel.AuditLog`.
- Migration: `0006_content_studio_workflow`.

### Frontend (`apps/admin`)

- Layout + tabs: `admin.content.tsx`
- Overview, articles table, editor, translations, calendar list, SEO analytics placeholder
- `admin-api.ts` client helpers
- Sidebar section **Content Studio**

## Reused infrastructure

| Component | Location |
| --- | --- |
| Article storage & public serializers | `content_seo.models`, `content_seo.serializers` |
| Admin authentication | `IsAdmin`, `AdminPrincipal` |
| Audit trail | `control_panel.models.AuditLog` |
| Markdown public format | Same `content` text field as user guides |
| Design tokens | Existing admin `AdminShell`, KPI cards, tables |

## Permission matrix (P0)

| Action | Enforcement |
| --- | --- |
| View dashboard / articles | `IsAdmin` |
| Edit drafts | `IsAdmin` + revision token |
| Workflow / publish / unpublish | `IsAdmin` + validation rules |
| Public draft access | Denied (`CONTENT_DRAFT_PREVIEW` unchanged) |
| AI publish | Not implemented (N/A) |

## Phase 1 articles integration

| Slug | Locales in DB | Studio behavior |
| --- | --- | --- |
| `virtual-soch-turmagini-sinab-korish` | uz, ru, en | Listed/edited in place |
| `textured-crop-soch-turmagi` | uz, ru, en | Same |
| `shampun-tarkibini-tekshirish` | uz, ru, en | Same |

Slugs, identifiers, and copy from seeds/migrations are preserved. **No article was published during implementation.**

## Test results

| Suite | Result |
| --- | --- |
| Django `content_seo` (public + admin) | **10/10 OK** (`MYSALOON_FORCE_SQLITE_TESTS=1`) |
| Admin `vite build` | **OK** |

Commands:

```powershell
cd backend
$env:MYSALOON_FORCE_SQLITE_TESTS="1"
python manage.py test content_seo.admin_tests content_seo.tests
```

```powershell
cd apps/admin
npm run build
```

## Screenshots

- **Public article previews (existing):** `docs/content-seo-previews/` — reference layouts for Phase 1 drafts.
- **Admin Studio UI:** capture locally after `apps/admin` dev + backend with migration `0006` and admin JWT login (not included in this pass).

## Git state

- Branch: `feat/admin-content-studio-p0`
- Base commit: `7c22e117`
- P0 file changes: uncommitted at report time — request git commit when ready for PR.

## Remaining blockers (owner review)

1. **Approve P0 UX copy** (Uzbek labels in admin) and editor field set.
2. **Run migration `0006` on staging** before backend deploy.
3. **Scheduler ADR** for `scheduled_publish_at` (field exists; no worker).
4. **P1 approval** for paid AI calls in non-mock environments.
5. **P2 credentials** for GSC / GA4.

## P1 / P2 preview

See `docs/MYSALOON_ADMIN_CONTENT_STUDIO_IMPLEMENTATION_PLAN.md`.

---

**Stop point:** Owner review on this branch before merge, staging deploy, or further expansion.