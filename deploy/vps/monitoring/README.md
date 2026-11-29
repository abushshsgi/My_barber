# MySaloon VPS monitoring (proposal)

**Not activated in production** without owner approval. No new SaaS agents installed in this pass.

## Components

| File | Role |
| --- | --- |
| [`operator-health-sweep.example.sh`](operator-health-sweep.example.sh) | 5‑min cron: HTTP, Redis, PostgreSQL, disk, memory, backup age, AI/worker/scheduler signals |
| [`alert-routing.example.env`](alert-routing.example.env) | Thresholds and optional email/Telegram hooks |

## Operational thresholds

| Signal | Default threshold | Alert token |
| --- | --- | --- |
| Root disk use | ≥ **85%** | `DISK` |
| Swap used | ≥ **1200 MiB** | `SWAP` |
| MemAvailable | &lt; **256 MiB** | `MEMORY` |
| API `GET /health/` | not **200** | `API` |
| User home | not **200** | `USER` |
| Admin shell | not **200** or **302** | `ADMIN` |
| `redis-cli PING` | not `PONG` | `REDIS` |
| `pg_isready` | not `ready` | `PG` |
| Daily dump age | &gt; **26 h** | `BACKUP_STALE` |
| Hair aggregation worker journal `err` (1 h) | &gt; **3** lines | `AGG_WORKER` |
| `mysaloon` journal lines matching morph/AI failure heuristics (1 h) | &gt; **10** | `AI_FAILURES` |
| Scheduled articles overdue &gt; **2 h** | count ≥ **1** | `SCHED_PUBLISH` (informational until cron enabled) |

## Suggested install (after approval)

```bash
install -m 750 deploy/vps/monitoring/operator-health-sweep.example.sh /usr/local/bin/mysaloon-health-sweep.sh
install -m 640 deploy/vps/monitoring/alert-routing.example.env /etc/mysaloon/health-sweep.env
touch /var/log/mysaloon-health-sweep.log && chmod 640 /var/log/mysaloon-health-sweep.log
# echo '*/5 * * * * root /usr/local/bin/mysaloon-health-sweep.sh' > /etc/cron.d/mysaloon-health-sweep
```

**Rollback:** remove `/etc/cron.d/mysaloon-health-sweep` — no service restart required.

## Existing signals to reuse

- Django [`/health/`](../../../backend/config/urls.py) (Redis subset)
- Admin Morph AI errors UI (human); sweep uses journal heuristic only
- `certbot.timer`, `/etc/cron.d/mysaloon-backup`, nginx access logs (manual)
- [`read-only-production-audit.sh`](../read-only-production-audit.sh) for monthly depth