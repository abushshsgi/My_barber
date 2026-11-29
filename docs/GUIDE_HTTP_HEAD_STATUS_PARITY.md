# Guide HTTP GET/HEAD status parity

**Date:** 2026-11-29  
**Candidate fix branch:** `feat/guide-head-status-parity` (pending deploy approval)

## Root cause

Nginx forwards both GET and HEAD to Nitro. `injectSeoIntoHtml()` (which sets **404** for unpublished/unknown guides via `probeGuideArticle()`) ran only when `request.method === "GET"` in [`apps/user/src/server.ts`](../apps/user/src/server.ts).

HEAD requests skipped that middleware and kept the TanStack SSR shell response (**200**), while GET received the corrected status.

**Not** nginx caching, redirects, or `probeGuideArticle()` logic.

## Fix (minimal)

In `server.ts`:

1. Run SEO injection for **`GET` and `HEAD`** HTML responses.
2. For **HEAD**, return `new Response(null, { status, headers })` after injection (no body, same status/headers as GET would have had pre-body transforms).
3. **GET** path unchanged (morph LCP shell + `lang` attribute still apply only to GET).

## Verification

| Environment | GET | HEAD |
| --- | --- | --- |
| Production (pre-fix) | 404 | **200** |
| Local Nitro post-fix | 404 | **404** |
| Playwright `seo.spec.ts` | pass | pass (8 tests, incl. uz/ru/en) |
| `npm run build` | pass | — |

## Changed files

- `apps/user/src/server.ts`
- `apps/user/e2e/seo.spec.ts`

## Deploy note

Frontend-only patch. No backend, DB, or nginx config change required.