# MySaloon Content Studio — Security Report (P0)

**Scope:** Admin content API + editor UI on `feat/admin-content-studio-p0`  
**Threat model:** Authenticated admin operators; hostile clients calling APIs directly

## Authentication & authorization

| Control | Implementation |
| --- | --- |
| Admin-only APIs | `permission_classes = [IsAdmin]` on all `admin_views` |
| No second auth system | Reuses `AdminJWTAuthentication` / `AdminPrincipal` |
| Direct API abuse | Unauthenticated → 401/403 (verified `test_overview_requires_admin`) |
| Publish gate | Server checks `workflow_status` + SEO errors |

Frontend button hiding is **not** relied upon for security.

## Data integrity

| Control | Implementation |
| --- | --- |
| Optimistic concurrency | `expected_revision` vs `content_revision` → **409** |
| Revision history | `SeoArticleRevision` before each save |
| Audit trail | `AuditLog` on create/update/workflow/publish/unpublish/restore |
| Unique slug×locale | DB constraint |

## XSS & content safety

| Control | Implementation |
| --- | --- |
| Stored content | Markdown text; `sanitize_article_markdown` strips script/event handlers on PATCH |
| Public rendering | Existing user app markdown pipeline (unchanged) |

## Secrets

| Control | Implementation |
| --- | --- |
| AI keys | Not used in P0 admin content paths |
| GSC/GA4 | Not integrated in P0 |

## CSRF

Admin SPA uses Bearer tokens (not cookie session) for API — consistent with existing admin apps.

## Mass assignment

`AdminSeoArticleWriteSerializer` whitelists fields; status/publish not writable via PATCH (use workflow/publish endpoints).

## SSRF / references

`sources` and markdown links are not fetched server-side in P0 (no automatic URL retrieval).

## Sensitive data

Editor APIs do not expose user selfies, scan history, or private Morf assets.

## Concurrent editing

Revision conflict returns explicit error; no silent overwrite.

## Gaps (tracked)

| Gap | Phase |
| --- | --- |
| Per-role content capabilities (editor vs publisher) | P1 — still `IsAdmin` only |
| Rate limiting on AI endpoints | P1 |
| Scheduled publish worker hardening | P2 |
| Rich HTML editor attack surface | N/A — markdown only P0 |

## Verification performed

- Permission test (anonymous overview)
- Revision conflict test
- Publish without approval test
- Django tests: 16/16 on `content_seo` studio modules (see implementation report)