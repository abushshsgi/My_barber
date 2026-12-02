# MySaloon product roadmap

**Last updated:** 2026-12-02  
**Current release:** [3.2.2](../CHANGELOG.md#322--2026-12-02--admin-morf-gallery-media-hotfix) · **Next:** [3.2.3](../CHANGELOG.md#323--2026-12-02--admin-performance--launch-coordination) (admin perf)

## Shipped (3.2.0)

| Theme | Outcome |
| --- | --- |
| AI platform | Gemini for Hair Advisor, Scanner intelligence, Content Studio, translation/SEO; Runware for Morf try-on (existing architecture retained). |
| Guides & tours | Inventory-backed guides, spotlight targets, Admin Academy editor, mobile/barber tours. |
| SEO & content | Nine-locale draft articles, GSC/GA4 admin integration (credential-gated sync). |
| Morf | Women persona assets and catalog/try-on mapping consistency. |

## Next (3.3.x — owner gated)

| Item | Gate |
| --- | --- |
| Publish SEO Phase 1 articles (≤3 slugs × 3 locales) | Owner content approval per slug |
| Live Content Studio AI on production budget | `GEMINI_API_KEY` + spend review |
| GSC/GA4 scheduled sync in production | Google service account + property IDs |
| Guide coverage QA on physical devices | Optional post-waiver spot checks |

## Later (4.0+)

| Theme | Notes |
| --- | --- |
| Content Studio P2+ | Scheduling, multi-channel publish, analytics loop |
| Hair Advisor ingredient DB expansion | Migration train beyond prod-applied set |
| Partner monetization & booking depth | Existing barber app roadmap items |

*Roadmap is authoritative for planning; availability in production follows deploy SHAs and owner gates — not branch tips alone.*