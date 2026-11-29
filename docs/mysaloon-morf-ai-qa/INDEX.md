# Morf AI — QA screenshots (local audit)

Captured **2026-11-29** against dev server `http://127.0.0.1:3002` (isolated from ports 8000 / 8001 / 5174).

| File | Route / note |
| --- | --- |
| [ai-style-selfie-upload-mobile.png](./ai-style-selfie-upload-mobile.png) | `/ai-style` — Morf AI selfie upload (mobile) |
| [explore-mobile-kashfiyot.png](./explore-mobile-kashfiyot.png) | `/explore` — Explore + Morf AI card |
| [hairstyle-detail-api-missing-404.png](./hairstyle-detail-api-missing-404.png) | `/explore/men-mid-fade` without live API upstream — documents dev proxy gap, not production |

Branch fixes (indeterminate progress, result contrast, download) land on `feat/morf-ai-ecosystem-quality`; screenshots above are **pre-fix** baseline on port 3002.