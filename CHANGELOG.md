# Changelog

All notable changes to the MySaloon monorepo are documented here.  
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions use [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.4.0] — 2026-12-03 — Media & Growth

### Added

- Public blog (`/blog`), editorial Media Library, first-party SEO analytics aggregation (bot filter, dedupe, rollup, CSV export).
- Admin Content Studio: Gemini writer/translator/SEO assistant, Runware Image Studio, human approval and persistent AI jobs (cancel/retry/budget).
- Author profiles, related articles, reading progress, TOC, blog search; RSS/sitemap/canonical helpers.
- Draft-only `ensure_v340_release_drafts` and isolated QA fixture command (never auto-published to production).

### Fixed

- Guest access to `/blog` routes (no auth redirect on public editorial surfaces).

### Deploy

- Production backup `release-20261203-185233`; migrations `content_seo` 0013/0014 applied; backend/user/admin pinned; `ensure_v340_release_drafts` idempotent (21 created, 9 updated drafts).

## [3.3.0] — 2026-12-02 — Admin Experience (batch C)

### Added

- Content AI jobs: admin retry (`POST …/ai/jobs/<id>/retry/`) for failed/cancelled jobs; UI actions on Content AI jobs page.
- Morf try-on queue: admin per-job cancel/retry (`POST admin/morph-ai/queue/` with `cancel_job` / `retry_job`) and UI on queue + list views.
- Premium section chrome: Finance (12-tab shell), Statistics (`AdminSectionLayout`), Hisob raqam & Payouts shells, Users `AdminPageShell`.
- Business lists: Subscriptions, Salons, Barbers, Bookings — `AdminPageShell` / `AdminSectionCard` + `AdminQueryBoundary`.
- Finance QR: shadcn filters and section card layout.
- Authenticated capture: `scripts/capture-batch-c.mjs` + `e2e/admin-experience-screenshots.spec.ts` (1440 / 1024 / 390).

### Changed

- AI Control: models, budgets, monitoring, overview — `AdminQueryBoundary` / `AdminSectionCard` patterns.
- Morf queue/errors — section cards (no duplicate page title under Morf shell); processing sample + job actions.
- Content / Parvarish overview, articles, catalog, verification — duplicate headers removed under section layouts.
- Statistics sub-nav — unified `AdminSectionTabNav` tokens.

### Unchanged / policy

- v3.2.6 Morf HMAC gallery, wallet lock, unpaid AI smoke-only resolve; SEO publish and live paid eval remain owner-gated.

## [3.2.6] — 2026-12-02 — Admin platform batch C (section shell + Content AI jobs)

### Added

- Shared `AdminSectionLayout`, `AdminSectionTabNav`, `AdminQueryBoundary` for premium section chrome across AI Control, Morf, Parvarish, and Content Studio.
- Content Studio: platform-wide recent AI jobs API (`GET admin/content/ai/jobs/recent/`) and admin UI (health, filters, cancel queued jobs, article deep links).

### Changed

- AI Control: layout padding, audit log table, feature toggles with loading/error states.
- Morf / Parvarish / Content parent routes use unified section headers and tab navigation.

### Unchanged / policy

- v3.2.5 design system and wallet lock retained; Morf gallery HMAC security unchanged.
- No fabricated metrics; no paid AI smoke beyond existing resolve preview.

## [3.2.5] — 2026-12-02 — Admin platform batch B (design system + AI admin)

### Added

- Shared `AdminPageShell`, section cards, quick links, data tables; premium dashboard quick navigation + live AI provider strip (Gemini/Runware configured flags only).
- AI Control overview: safe provider metadata from backend (`providers` block, no secrets).
- Barber wallet lock/unlock on hisob-raqam (`POST admin/accounts/<id>/lock/`).

### Changed

- Admin shell: real `/auth/me` profile, token logout (no demo user).
- Academy, Content Studio hub, AI Control models — design-system layout and loading/error states.

### Unchanged / policy

- v3.2.4 fixes retained; no fabricated metrics; no paid smoke beyond resolve preview.

## [3.2.4] — 2026-12-02 — Admin platform integration batch A

### Fixed

- AI Control audit logs: trailing slash on `admin/ai-control/logs/` so Django route resolves.
- AI Control overview: real budget, provider breakdown, 7-day window, latency and error summary.

### Added

- AI Control monitoring: unpaid provider resolve smoke test (`GET admin/ai-control/resolve/`).
- Product verification alerts panel on Parvarish verification (list + mark read).
- Platform admin create dialog (`POST admin/admins/`).
- Academy guides: design-system list (search, empty/error), editor with configurable spotlight `target_id`, step preview.

### Unchanged / policy

- GSC/GA4 disconnected without Google env; SEO drafts unpublished without owner approval.
- No paid AI smoke beyond resolve preview; Morf gallery 3.2.2 hotfix preserved.

## [3.2.3] — 2026-12-02 — Admin performance & launch coordination

### Changed

- Admin production build: TanStack Router `autoCodeSplitting` plus vendor `manualChunks` (recharts, radix, lucide, query, router). Main entry **~118 kB** minified (**~34 kB gzip**), down from **~1,942 kB** (**~508 kB gzip**); heavy chart routes load on demand.

### Documentation

- Root `ROADMAP.md` (shipped / gated / beta matrix) and multilingual **3.2.3** release notes under `docs/releases/`.
- Coordinator sign-off: intelligence 3.2.1 scope remains baseline; no gallery hotfix changes.

### Unchanged / policy

- Gemini + Runware architecture unchanged; **$0** paid eval without approval.
- GSC/GA4: disconnected without `GOOGLE_GSC_PROPERTY_URL`, service account JSON/file, and GA4 property analogs.
- SEO nine-locale drafts remain unpublished until owner approval.

## [3.2.2] — 2026-12-02 — Admin Morf gallery media hotfix

### Fixed

- Admin Morf preview/list gallery now returns HMAC-signed private media URLs (`pmac`/`puid`/`pexp`) so thumbnails load without exposing anonymous access.
- Admin gallery UI: lazy-loaded images, single signed-URL refresh on expiry, fallback placeholder on missing files (no 404 retry storm).

## [3.2.1] — 2026-12-01 — Intelligence & Experience (release integration)

**Release target:** `main` after commits `86a6818d`…`f2e739b8` plus QA entitlement fixes.

### Added

- Central AI platform registry, concurrent limits, and admin AI Control Center.
- Content Studio Phase 3: async Content AI worker (Redis), social/creative/TM/glossary admin surfaces, GSC/GA4 article rollup UI, publish calendar controls.
- Hair Advisor recognition metrics, real-image eval framework (no fabricated photos), and live-eval budget CLI (`run_live_ai_evaluation` dry-run).

### Fixed

- Intelligence QA batch: `approved_at` publish gate, Redis test DB 15, bookings test discovery.
- Hair Advisor integration tests: proper **Plus** entitlements instead of skipped `morph_care` gates; labeled hybrid fixtures required in CI.

### Unchanged / policy

- Gemini LLM + Runware image pipeline preserved; no unapproved SEO publication; GSC/GA4 remain disconnected without Google env.
- No paid live AI evaluation without explicit budget approval.

## [3.2.0] — 2026-12-01 — Intelligence & Experience Update

**Release commit:** `e331bad4` (deploy target; verify production SHA after VPS deploy)  
**Codename:** Intelligence & Experience Update

### Added

- Content Studio P1: Gemini-backed AI jobs (outline, draft, rewrite, SEO, translate) with fixture mode for CI and budget caps.
- Google Search Console and GA4 integration scaffolding, admin SEO analytics snapshot, and sync commands when `GOOGLE_*` credentials are set.
- Product guide engine: inventory-driven route guides (~290+ surfaces), function-specific spotlight targets (Morf, Scanner, Care, Explore, Barber, Admin), icons/animation metadata.
- Admin Academy guide editor (`/admin/academy/guides/editor`) and help-center APIs (UZ/RU/EN).
- Interactive tours for user web, mobile-native tour host, and barber partner surfaces.
- Nine multilingual SEO article **drafts** (3 topics × UZ/RU/EN) via `ensure_seo_nine_locales` — not auto-published.
- Women Morf persona catalog assets and try-on mapping fixes; published-asset expectations aligned in chat catalog tests.

### Changed

- Deploy seeds: `seed_route_guides`, `ensure_seo_nine_locales`, women explore assets on backend migrate/deploy path.
- GSC/GA4 API client hardening and disconnected-state behavior when credentials are missing.

### Fixed

- Main CI: Django test discovery (`accounts` package), frontend lint/build gates on current `main`.
- Chat catalog tests for women's published persona assets.
- Women hairstyle list fallback when persona image refs are absent.

### Security

- Private media authorization train (prior releases) preserved; no credential values committed.

### Known limitations

- Live Gemini and Runware calls require production `GEMINI_API_KEY` and `RUNWARE_API_KEY`; CI uses fixture/mock modes only.
- GSC/GA4 live sync requires `GOOGLE_GSC_PROPERTY_URL`, `GOOGLE_GSC_SERVICE_ACCOUNT_JSON` or `GOOGLE_GSC_SERVICE_ACCOUNT_FILE`, and GA4 analogs — see `backend/config/settings.py`.
- SEO Phase 1 articles remain **draft** until owner publication approval.
- Physical mobile device QA: **waived by owner** for this release.

## [3.1.0] — 2026-11-30

Train merges on `main`: private media security, Content Studio P0, Hair Advisor and Morf AI integration, international SEO shell, main CI recovery.

## [3.0.0] — 2026-11-27

MySaloon V3 ecosystem: Nitro SSR user app, Scanner V3 paths, SEO phase-1 infrastructure, production VPS layout.

[3.2.0]: https://github.com/abushshsgi/My_barber/compare/e32fcb3e...e331bad4
[3.1.0]: https://github.com/abushshsgi/My_barber/compare/f0573e39...85aac52b
[3.0.0]: https://github.com/abushshsgi/My_barber/releases/tag/v3.0.0