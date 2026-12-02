# MySaloon product roadmap

**Last updated:** 2026-12-02  
**Production baseline:** [v3.2.2](CHANGELOG.md#322--2026-12-02--admin-morf-gallery-media-hotfix) (`54f38a4a`)

Authoritative copy also lives in [`docs/PRODUCT_ROADMAP.md`](docs/PRODUCT_ROADMAP.md).

## Shipped

| Version | Theme |
| --- | --- |
| **3.2.2** | Admin Morf gallery HMAC-signed private media; lazy thumb load |
| **3.2.1** | AI Control Center, Content Studio worker, Hair Advisor eval + Plus QA |
| **3.2.0** | Guides (~294 routes), nine-locale SEO drafts, GSC/GA4 scaffolding, tours |

## In progress (3.2.3)

| Item | Status |
| --- | --- |
| Admin bundle: route-level splits + vendor chunks | **Ready** — main entry ~118 kB (was ~1,942 kB) |
| Intelligence tracker Phase 3B partial items | Shipped in 3.2.1; GSC/GA4 live sync credential-gated |
| Product launch notes / changelog | This release |

## Next (3.3.x — owner gated)

| Item | Gate |
| --- | --- |
| Publish SEO Phase 1 (≤3 slugs × UZ/RU/EN) | Per-slug owner approval |
| Live Gemini / Runware production budget | Keys + spend review |
| GSC/GA4 scheduled production sync | `GOOGLE_GSC_*`, `GOOGLE_GA4_*` on VPS |
| Paid live AI evaluation batch | `LIVE_AI_EVAL_APPROVED=1` (~$0.71 cap) |
| Hair Advisor real-camera eval | Owner-approved product photos in repo |

## Later (4.0+)

Content Studio P2 (multi-channel publish loop), Hair Advisor ingredient DB expansion, partner monetization depth.

## Beta vs planned

| Surface | State |
| --- | --- |
| Content Studio live AI | **Beta** — fixture/CI default; live requires env |
| SEO articles (9 drafts) | **Draft** — not published |
| GSC/GA4 article rollup | **Released UI** — data **disconnected** until Google creds |
| Mobile device QA | **Waived** — owner; Playwright contract tests only |

*Availability in production follows deployed SHA and owner gates, not branch tips alone.*