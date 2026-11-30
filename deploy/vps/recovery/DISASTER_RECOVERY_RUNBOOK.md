# MySaloon — Disaster recovery runbook (single VPS)

**Classification:** Ops. **Does not authorize** production changes by itself — follow owner gates in [`OWNER_AUTHORIZATION_RESTORE.md`](OWNER_AUTHORIZATION_RESTORE.md).

## Scope

| Tier | Definition |
| --- | --- |
| **RPO (measured baseline)** | Daily PostgreSQL dump **03:00 +05**; verified **2026-11-30** success. Worst-case loss ≈ **24 h** if only daily cron; typical **&lt; 24 h** since last successful dump. Django media (~18 MiB on disk) **not** in DB dump — separate RPO for uploads. |
| **RTO (estimate, not drill-measured)** | **30–90 min** API-only rollback from git; **1–3 h** full stack rebuild + `pg_restore` (~274 MiB dump) on same host without parallel agent. **Unverified** until isolated restore drill completes. |

## Decision tree

```
Outage?
├─ HTTP/API only → §1 Nginx / systemd
├─ Data corruption / bad migrate → §2 DB restore (isolated first)
├─ Lost VPS → §3 Rebuild host + restore backups
└─ Frontend-only bad deploy → §4 Frontend rollback
```

## §1 — API or user site down (no data loss)

1. Read-only audit: `bash deploy/vps/read-only-production-audit.sh` (SSH).
2. `systemctl status mysaloon mysaloon-user nginx` — **do not restart** until incident owner agrees.
3. `nginx -t`; check certbot expiry (`certbot certificates`).
4. `curl -sS https://api.mysaloon.uz/health/` — expect **200** with Redis ready.
5. Roll forward fix: authorized `deploy-backend.sh` / `deploy-frontends.sh` from known-good SHA.

## §2 — PostgreSQL recovery (production)

**Prerequisites:** Owner sign-off; latest **valid** dump (daily or release `postgres-full.dump` + sha256).

1. Identify artifact:
   - Daily: `/var/backups/mysaloon/mysaloon_YYYY-MM-DD_03-00-01.dump`
   - Release: `/var/lib/mysaloon/backups/release-*/postgres-full.dump`
2. Verify: `sha256sum -c postgres-full.dump.sha256` (if present); `pg_restore -l` **must succeed**.
3. **Never** restore directly into `mysaloon_db` without written outage declaration.
4. Preferred: isolated drill [`pg-isolated-restore-verify.sh`](pg-isolated-restore-verify.sh) on `mysaloon_restore_test_*` or Docker [`docker-compose.pg-restore-isolated.yml`](docker-compose.pg-restore-isolated.yml).
5. Production cutover (owner only): stop API → restore → `migrate --plan` → start API → `/health/` smoke.

## §3 — Full host loss

1. Provision Ubuntu 24.04 VPS (same major PG **16**).
2. Restore TLS (certbot), nginx configs from repo `deploy/vps/nginx/`.
3. Restore code paths: `/opt/mysaloon/Mybarber`, `/var/www/mysaloon/source`.
4. Restore DB from **off-site copy** (not yet verified — until restic pilot) or last known daily dump from surviving media.
5. Restore `user-dist` from latest release tarball if FE rebuild not possible.

## §4 — Frontend rollback

1. Use latest release dir with `user-dist.tar.gz` (e.g. `release-20261129-143119`).
2. `tar -xzf user-dist.tar.gz -C /opt/mysaloon/Mybarber/apps/user/dist` (adjust paths per deploy report).
3. `systemctl restart mysaloon-user` — **requires ops approval** (brief blip).

## §5 — Post-incident

- Update [`MYSALOON_INFRASTRUCTURE_RECOVERY_MONITORING_REPORT.md`](../../../docs/MYSALOON_INFRASTRUCTURE_RECOVERY_MONITORING_REPORT.md) verification log.
- File RPO/RTO **measured** values if drill was executed.

## References

- [`ROLLBACK_RUNBOOK.md`](ROLLBACK_RUNBOOK.md)
- [`../backup/BACKUP_ARTIFACT_TYPES.md`](../backup/BACKUP_ARTIFACT_TYPES.md)
- [`../backup/offsite-encrypted-backup.procedure.md`](../backup/offsite-encrypted-backup.procedure.md)