# Content Studio — Scheduled Publication ADR

**Status:** Proposed (P2)  
**Date:** 2026-11-29

## Context

`scheduled_publish_at` and `workflow_status=scheduled` are persisted today. **No worker executes schedules automatically.** The admin calendar list is honest metadata-only until this ADR is implemented.

## Options evaluated

| Option | Reliability | Ops complexity | Fits MySaloon today |
| --- | --- | --- | --- |
| **A. Cron/systemd + Django management command** | High (single leader) | Low on VPS | **Yes** — no Celery/RQ in repo |
| B. Redis queue worker (RQ/Celery) | High with worker fleet | High | **No** — no worker process in tree |
| C. Railway/cron HTTP hook | Medium | Medium | Possible for backend deploy |

## Recommendation

**Option A** for production VPS:

1. Management command `publish_scheduled_content` (idempotent):
   - `SELECT FOR UPDATE` rows where `workflow_status=scheduled`, `scheduled_publish_at <= now()`, `status=draft`.
   - Re-validate workflow approved path + SEO errors.
   - Call existing `publish_article` service (snapshot public content).
   - Log `AuditLog` + failure row on validation error.
2. systemd timer or host cron every 1–5 minutes (`Asia/Tashkent` in settings).
3. No automatic install in this branch — ops enables after owner approval.

## Requirements (when implemented)

- Approved revision at execution time (re-run SEO persistence).
- Timezone-aware `scheduled_publish_at`.
- Idempotent: second run must not double-publish.
- Transactional row lock.
- Failure visible in admin calendar + logs.
- Schedule cancellation via existing `cancel_schedule` workflow.

## Not in scope now

- Starting workers on developer machines.
- Production cron enablement.
- Presenting schedule UI as “auto-publish live” (UI must state execution pending ops).