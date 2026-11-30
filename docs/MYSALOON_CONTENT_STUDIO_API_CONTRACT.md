# MySaloon Content Studio — Admin API Contract

**Base URL:** `/api/v1/admin/content/`  
**Auth:** `Authorization: Bearer <admin_access JWT>`  
**Permission:** `IsAdmin` on all routes below

## Dashboard

### `GET overview/`

**Response 200** (JSON, excerpt):

```json
{
  "article_topics": 3,
  "locale_versions": 9,
  "published_locale_versions": 0,
  "draft_locale_versions": 9,
  "in_review": 0,
  "approved": 0,
  "scheduled": 0,
  "topics_missing_translation": 0,
  "locale_rows_with_seo_issues": 0,
  "recent_updates": [],
  "data_source": "content_seo.SeoArticle",
  "generated_at": "2026-11-29T12:00:00+00:00"
}
```

## Articles (grouped by slug)

### `GET articles/`

Query: `search`, `category`, `locale`, `status`, `workflow`, `page`, `page_size`

**Response 200:**

```json
{
  "count": 3,
  "page": 1,
  "page_size": 25,
  "results": [
    {
      "slug": "virtual-soch-turmagini-sinab-korish",
      "title_primary": "...",
      "locales": {
        "uz": { "id": "uuid", "status": "draft", "workflow_status": "draft", "seo_errors": 0 }
      },
      "missing_locales": [],
      "seo_errors": 0,
      "published_locales": []
    }
  ]
}
```

List endpoints **omit** full `content` bodies.

### `POST articles/create/`

Body: `AdminSeoArticleWriteSerializer` fields.  
**201** article object | **400** duplicate slug+locale

### `GET|PATCH articles/<uuid>/`

**PATCH body:** partial fields + optional `expected_revision` (int).  
**409** revision conflict: `{ "detail": "...", "current_revision": N }`  
**200** full `AdminSeoArticle` including `seo_validation`, `latest_seo_run`, `content_revision`

## Workflow

### `POST articles/<uuid>/workflow/`

Body: `{ "action": "<name>", ... }`

| action | Effect |
| --- | --- |
| `submit_review` | → `in_review` |
| `approve` | → `approved` |
| `reject` | in_review → `draft` |
| `archive` | → `archived` |
| `schedule` | requires `scheduled_publish_at` ISO |
| `cancel_schedule` | clears schedule → `approved` |

## Publication

### `POST articles/<uuid>/publish/`

**200** on success | **400** workflow or SEO errors `{ "errors": [{ "code", "message" }] }`  
Creates `SeoValidationRun` before blocking on errors.

### `POST articles/<uuid>/unpublish/`

**200** — `status=draft`, `published_at=null`

## Revisions

### `GET articles/<uuid>/revisions/`

Array of `{ id, revision_number, summary, snapshot, created_at }`

### `POST articles/<uuid>/revisions/<uuid>/restore/`

**200** article — does not restore publication fields

## SEO

### `GET articles/<uuid>/seo/`

Live computed summary (same rules as persisted run).

### `POST articles/<uuid>/seo/run/`

**201** `SeoValidationRun` + `issues[]`

### `GET articles/<uuid>/seo/runs/`

Last 20 persisted runs.

## Translations

### `GET topics/<slug>/locales/`

Array of full admin article objects for that slug.

## Preview

### `GET articles/<uuid>/preview/`

Public-shaped payload + `is_admin_preview: true`

## Public API (unchanged)

- `GET /api/v1/content/articles/?locale=uz`
- `GET /api/v1/content/articles/<slug>/?locale=uz`

Drafts → **404** unless `CONTENT_DRAFT_PREVIEW` (must stay off in production).

## Error conventions

- **401/403** — missing/invalid admin token
- **404** — unknown article UUID / slug
- **400** — validation (`detail` or field errors)

## Versioning

Follows existing `/api/v1/` prefix; no separate admin API version.