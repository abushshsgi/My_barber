# PostgreSQL isolated restore test plan (non-production)

**Status:** Plan only — do not run against `mysaloon_db` or production staging without owner sign-off.

## Objective

Prove that daily and release backups can be restored into an isolated database with checksum verification, without touching production connections.

## Prerequisites

- Owner-approved maintenance window (no prod DB writes required; test uses separate database name).
- Source artifact: latest `/var/backups/mysaloon/mysaloon_YYYY-MM-DD_03-00-01.dump` **or** `release-*/postgres-full.dump`.
- Empty database name: `mysaloon_restore_test_YYYYMMDD` on same host **or** disposable Docker PG16 container on operator workstation.

## Steps (VPS isolated DB)

1. `sudo -u postgres createdb mysaloon_restore_test_$(date +%Y%m%d)`
2. `sudo -u postgres pg_restore -d mysaloon_restore_test_... --no-owner --no-acl -j 4 /var/backups/mysaloon/mysaloon_LATEST.dump`
3. Row-count smoke (read-only SQL):
   - `SELECT count(*) FROM django_migrations;`
   - `SELECT count(*) FROM content_seo_seoarticle;`
   - `SELECT count(*) FROM hair_advisor_hairscan LIMIT 1;` (if table exists)
4. Compare migration list to `release-*/content_seo_migrations.txt` if testing a release bundle.
5. `sudo -u postgres dropdb mysaloon_restore_test_...` after evidence captured.

## Steps (off-host Docker — preferred for DR)

1. Owner sign-off: [`recovery/OWNER_AUTHORIZATION_RESTORE.md`](recovery/OWNER_AUTHORIZATION_RESTORE.md).
2. Copy dump to approved host only (encrypted transfer; do not commit).
3. `docker compose -f deploy/vps/recovery/docker-compose.pg-restore-isolated.yml up -d`
4. `bash deploy/vps/recovery/pg-isolated-restore-verify.sh /path/to/artifact.dump`
5. Delete local copy after evidence log archived.

## Success criteria

- `pg_restore -l` passes on artifact before test.
- Restore completes without ERROR (warnings on extensions acceptable if documented).
- Critical app tables present with non-zero counts where expected on production.
- Evidence saved: restore duration, DB size, migration max id — in ops ticket (not in git).

## Rollback

N/A — isolated DB only. Production never switched.

## Follow-up (requires authorization)

- Encrypt daily dump (`age` or `gpg`) and push to off-site bucket (S3/R2/B2) via `restic` or `rclone crypt`.
- Align `pg_dump` client with server major version (server **16.15**, daily job uses **pg_dump 17** binary path).