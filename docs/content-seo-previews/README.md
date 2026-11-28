# Phase 1 article preview screenshots (isolated QA)

**Captured:** 2026-11-28  
**Environment:** Local only — Django `127.0.0.1:8002` (`DATABASE_URL=sqlite:///qa_verify_8001.sqlite3`, `CONTENT_DRAFT_PREVIEW=true`), Vite dev `:3000`, `?preview=1` on each URL.

**Not public.** Do not expose this stack to the internet.

## Layout

| Folder | Viewport width |
| --- | --- |
| `390/` | Mobile |
| `768/` | Tablet |
| `1440/` | Desktop |

File name pattern: `{locale}-{slug}-{width}.png`

## Local preview URLs (repeat the same stack)

```text
http://127.0.0.1:3000/guides/{slug}?preview=1
http://127.0.0.1:3000/ru/guides/{slug}?preview=1
http://127.0.0.1:3000/en/guides/{slug}?preview=1
```

## Regenerate

```bash
# Terminal 1 — port 8002 if 8001 is busy (do not use production port 8000)
cd backend && MYSALOON_QA_ISOLATED=1 DATABASE_URL=sqlite:///qa_verify_8001.sqlite3 CONTENT_DRAFT_PREVIEW=true python manage.py runserver 127.0.0.1:8002

# Terminal 2
cd apps/user && MYSALOON_CAPTURE_ARTICLE_SCREENSHOTS=1 CONTENT_API_URL=http://127.0.0.1:8002 DEV_API_TARGET=http://127.0.0.1:8002 CONTENT_DRAFT_PREVIEW=1 npx playwright test e2e/article-preview-screenshots.spec.ts
```