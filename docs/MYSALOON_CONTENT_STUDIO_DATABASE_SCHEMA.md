# MySaloon Content Studio — Database Schema

**Engine:** PostgreSQL (production); SQLite for local `MYSALOON_FORCE_SQLITE_TESTS=1`  
**App:** `content_seo`

## Existing core (unchanged identity)

### `content_seo_seoarticle`

| Column | Notes |
| --- | --- |
| `id` | UUID PK |
| `slug` + `locale` | **Unique together** (`uniq_seo_article_slug_locale`) |
| `title`, `seo_title`, `meta_description`, `excerpt`, `content` | Markdown body in `content` |
| `status` | `draft` \| `published` (public visibility) |
| `published_at` | Required for public list/detail |
| Editorial JSON | `sources`, `related_slugs`, `related_style_ids` |
| CTA | `conversion_cta_*` |
| Cover | `cover_image_path`, `cover_alt`, dimensions |

**Conceptual mapping:** Each row is both “article” and “locale translation” (no separate `ArticleTranslation` table — by design).

## P0 extensions

### Migration `0006_content_studio_workflow`

| Column | Purpose |
| --- | --- |
| `workflow_status` | Editorial lifecycle |
| `scheduled_publish_at` | Schedule metadata (no worker yet) |
| `content_revision` | Optimistic concurrency |
| `ai_review_status` | P1 placeholder |

### `content_seo_seoarticlerevision`

| Column | Purpose |
| --- | --- |
| `article_id` FK | CASCADE |
| `revision_number` | Unique per article |
| `snapshot` JSON | Field snapshot at save time |
| `created_by_admin_id` | Optional audit |
| `summary` | e.g. "Manual save" |

### Migration `0007_seo_validation_runs`

### `content_seo_seovalidationrun`

| Column | Purpose |
| --- | --- |
| `article_id` FK | CASCADE |
| `article_content_revision` | Ties run to editor revision |
| `error_count`, `warning_count`, `passed` | Aggregates |
| `created_at` | Timestamp |

### `content_seo_seovalidationissue`

| Column | Purpose |
| --- | --- |
| `run_id` FK | CASCADE |
| `code`, `kind`, `message`, `section`, `excerpt` | Deterministic check output |

## Audit (reuse)

`control_panel_auditlog` — `target_type=seo_article`, JSON before/after (ISO datetimes in snapshots).

## Not created (P1/P2)

- `AIReviewRun`, `AIReviewIssue`
- `PublicationEvent` (audit log used instead)
- `KeywordCluster`, `AnalyticsSnapshot`, `IntegrationSyncState`
- `ContentMedia` (cover paths remain on article row; reuse platform media storage later)

## Indexes

- `status`, `workflow_status`, `scheduled_publish_at`, `ai_review_status` on article
- `created_at` on revisions and validation runs
- `code`, `kind` on validation issues

## Production constraints

- **Do not** reset DB or re-seed Phase 1 (`0004`–`0005` migrations already applied in prod audits).
- Migrations `0006`–`0007` exist in repo; **apply on staging only** after owner approval (per implementation restrictions).

## ER (simplified)

```mermaid
erDiagram
  SeoArticle ||--o{ SeoArticleRevision : revisions
  SeoArticle ||--o{ SeoValidationRun : seo_validation_runs
  SeoValidationRun ||--o{ SeoValidationIssue : issues
```