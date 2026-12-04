# MySaloon v3.5.0 — optimization report

## Implemented (this release)

| Area | Change | Expected effect |
|------|--------|-----------------|
| Public blog list API | 45s Redis/LocMem cache for default locale list (`SeoArticleListView`) | Fewer DB hits on `/blog` SSR |
| User bundles | Existing `manualChunks` + `autoCodeSplitting` (unchanged, verified in `apps/user/vite.config.ts`) | Stable vendor splits |
| Google APIs | Retry on 429/5xx for GSC + GA4 HTTP calls | Safer sync under rate limits |
| Analytics ingest | Rate limit + dedupe preserved | No duplicate client events |

## Post-change HTTP probe

Re-run after deploy:

```bash
node scripts/v350-performance-baseline.mjs --url=https://mysaloon.uz
```

Compare JSON files in `docs/performance/`.

## Remaining (owner / VPS)

- Lighthouse mobile + desktop on `/`, `/blog`, `/explore`, `/ai-style`
- Nginx static asset TTL audit on VPS
- Explore route SSR cold-start investigation (baseline TTFB ~10.6s)
- API latency percentiles from production logs or monitoring snapshots

## Integrity

No fabricated Lighthouse or Core Web Vitals scores are recorded here.