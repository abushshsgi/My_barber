# MySaloon v3.5.0 — performance baseline

**Collected:** 2026-12-04 (HTTP probe, production `https://mysaloon.uz`)  
**Artifact:** `docs/performance/v350-baseline-2026-12-04.json`  
**Baseline release:** v3.4.0 (pre-optimization)

| Route | HTTP status | TTFB (ms) | HTML transfer (bytes) | Cache-Control |
|-------|-------------|-----------|------------------------|---------------|
| `/` | 200 | 749 | 8,670 | no-cache, must-revalidate |
| `/blog` | 200 | 140 | 5,240 | no-cache, must-revalidate |
| `/explore` | 200 | 10,663 | 9,520 | no-cache, must-revalidate |

## Not measured in this probe (requires Lighthouse / RUM)

- LCP, INP, CLS, FCP (mobile + desktop)
- JS bundle sizes (build artifact)
- API p50/p95/p99 (requires APM or load test)
- Redis hit ratio, VPS CPU/RAM (requires `collect_monitoring_snapshot` on VPS)

## Targets (v3.5.0)

| Metric | Target |
|--------|--------|
| Mobile Lighthouse | 90+ where achievable |
| Desktop Lighthouse | 95+ |
| LCP | ≤ 2.5s |
| INP | ≤ 200ms |
| CLS | ≤ 0.1 |
| Cached API p95 | ≤ 200ms |
| Standard API p95 | ≤ 500ms |

**Note:** `/explore` TTFB ~10.6s on this probe is a priority optimization signal (SSR/data path), not a fabricated improvement.