# MySaloon v3.5.0 — regression report

**Date:** 2026-12-04  
**Environment:** Local isolated QA (`MYSALOON_QA_ISOLATED=1`)

## Automated tests executed

| Suite | Result |
|-------|--------|
| `content_seo.test_growth_engine` | 4/4 PASS |
| `ops_monitoring.test_collector` | 2/2 PASS |
| `analytics.test_event_aliases` | 2/2 PASS |
| `apps/user` `external-browser.test.ts` | 16/16 PASS |

## Not executed in this run

- Full backend matrix (`run_intelligence_phase7.ps1`)
- Playwright user/admin e2e
- Physical Android / iPhone (see checklist)
- Instagram/TikTok in-app browsers on real devices

## Critical paths

| Path | Automated | Manual after deploy |
|------|-----------|---------------------|
| Auth / OAuth | Not re-run | Required |
| Payme | Not re-run | Required |
| Try-On | Not re-run | Required |
| Blog SEO routes | Prior v3.4 evidence + growth unit tests | Smoke `/blog` |
| Admin Content Growth | UI route added | Login + `/admin/content/growth` |

## Physical device QA

**Not performed** — see `V350_PHYSICAL_DEVICE_CHECKLIST.md`.