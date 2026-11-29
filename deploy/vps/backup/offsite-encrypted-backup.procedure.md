# Encrypted off-site backup — procedure (not activated)

**Status:** Proposal only. No bucket purchase, no production data transfer, and no timers enabled without owner approval.

## Goals

- Independent storage from VPS root disk (`/var/backups/mysaloon` ~8.6 GiB co-located with DB)
- Encryption at rest with operator-held keys
- Restorable copy verifiable via [`../recovery/pg-isolated-restore-verify.sh`](../recovery/pg-isolated-restore-verify.sh)

## Recommended stack: restic

| Step | Action |
| --- | --- |
| 1 | Owner provisions S3-compatible bucket (or B2/R2) + IAM/restricted API key |
| 2 | Install `restic` on VPS; `restic init --repo s3:...` with `RESTIC_PASSWORD` in root-owned `0600` file |
| 3 | Nightly: tag **latest daily dump only** + `release-*/postgres-full.dump.sha256` + `media-size.txt` (not full media unless approved) |
| 4 | Weekly: full `release-*` metadata list (avoid duplicating every historical dump if restic dedup handles) |
| 5 | Monthly drill: `restic restore latest` to isolated path → run verify script → delete |

## Alternative: rclone crypt

Wrap `/var/backups/mysaloon/*.dump` with `rclone copy` to `crypt-remote:` — simpler, no dedup; document retention manually.

## Alternative: age + second VPS

`age -r <pubkey> -o dump.age mysaloon_....dump` then `scp` to approved second host — minimal cost, weak lifecycle automation.

## What not to sync without review

- `/var/www/mysaloon/source/backend/.env`
- Raw `content_seo_dumpdata.json` containing unpublished drafts (same classification as DB)

## Recovery runbook (off-site)

1. Owner approves restore ticket ([`../recovery/OWNER_AUTHORIZATION_RESTORE.md`](../recovery/OWNER_AUTHORIZATION_RESTORE.md))
2. `restic restore <snapshot> --target /var/lib/mysaloon/offsite-restore-YYYYMMDD`
3. Verify checksum → `pg-isolated-restore-verify.sh`
4. Wipe restore target within 24 h

## Rollback of off-site pilot

Disable cron/systemd timer; `restic forget` policy pause; revoke API key at provider.