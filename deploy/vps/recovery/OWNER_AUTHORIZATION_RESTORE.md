# Production-derived backup restore — owner authorization

**Required before any step that copies, decrypts, or loads production PostgreSQL dumps off approved hosts.**

## Scope

| Action | Authorization |
| --- | --- |
| Read-only `pg_restore -l` on VPS daily path (`/var/backups/mysaloon/*.dump`) | Ops + logged ticket |
| Copy dump to operator workstation or second host | **Owner written approval** (data classification: PII + business) |
| `pg_restore` into isolated DB on same VPS (`mysaloon_restore_test_*`) | Owner + ops; **never** `mysaloon_db` or `mysaloon_hair_staging` overwrite |
| Docker/off-host restore | Approved restricted network only; delete artifact after evidence |
| Point Django staging at restored DB | Separate owner sign-off |

## Explicitly forbidden without approval

- Restoring into production `mysaloon_db`
- Overwriting existing staging databases
- Uploading dumps to unapproved cloud storage
- Enabling new systemd/cron jobs that touch production data paths

## Sign-off template (ops ticket)

```
Owner: _______________  Date: _______________
Artifact path + sha256: _______________
Target environment (isolated name / host): _______________
Retention of restored copy: _______________ (default: drop within 24h)
Operator: _______________
```

See [`POSTGRES_ISOLATED_RESTORE_TEST_PLAN.md`](../POSTGRES_ISOLATED_RESTORE_TEST_PLAN.md) and [`pg-isolated-restore-verify.sh`](pg-isolated-restore-verify.sh).