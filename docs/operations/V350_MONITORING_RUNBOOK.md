# MySaloon v3.5.0 — monitoring runbook

## Endpoints (admin JWT)

- `GET /api/v1/admin/monitoring/dashboard/` — live metrics + open alerts
- `POST /api/v1/admin/monitoring/collect/` — persist snapshot + evaluate thresholds
- `GET /health/?readiness=1` — DB + Redis readiness (not for public internet without protection)

## Cron (VPS)

```bash
cd /path/to/backend && python manage.py collect_monitoring_snapshot
```

Suggested: every 5 minutes via systemd timer or cron.

## Default thresholds

| Key | Warning | Critical |
|-----|---------|----------|
| disk_used_pct | — | ≥ 90% |
| tryon_queue pending | ≥ 50 | ≥ 200 |
| redis ok | — | false |

Override via `MONITORING_THRESHOLDS` in Django settings.

## Alert behavior

- Dedupe key per issue; open alert updates `last_seen_at`
- Auto-resolve when metric returns to normal

## Log rotation / backups

Not automated in app — validate existing VPS logrotate and DB backup jobs before deploy.

## Rollback

1. Revert deploy to v3.4.0 SHAs (backend `2f4391e4`, user `cacb76f0`).
2. Skip `ops_monitoring.0001` migration if rolling back DB (only if migration not applied in prod).