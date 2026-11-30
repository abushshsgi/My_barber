# MySaloon — Release rollback runbook

**No automatic rollback.** Each step needs an ops owner and change window.

## Frontend-only rollback

| Artifact | Path | Limitation |
| --- | --- | --- |
| Latest release bundle | `/var/lib/mysaloon/backups/release-20261129-143119/user-dist.tar.gz` | **No DB** in bundle — DB state unchanged |
| Prior full bundle | `/var/lib/mysaloon/backups/release-20261128-192013/` | Includes `postgres-full.dump` + sha256 |

**Steps (authorized):**

1. Confirm `deployed-sha` in bundle matches intended git SHA.
2. Extract `user-dist.tar.gz` to Nitro dist path (see unified deploy report).
3. Restart `mysaloon-user.service` only.
4. Verify `https://mysaloon.uz/version.json` `buildId` and public pages.

**Rollback of rollback:** Re-deploy from `origin/main` at current `deployed-sha` file under `/var/lib/mysaloon/deployed-sha`.

## Backend rollback

| Action | Risk |
| --- | --- |
| `git checkout <good-sha>` in `/var/www/mysaloon/source` | Code only |
| `systemctl restart mysaloon.service` | **~30–90 s** API blip |
| `migrate` reverse | **Avoid** unless DBA-approved — data loss risk |

**Pre-migrate gate (repo):** [`../backup/pre-release-db-backup-gate.sh`](../backup/pre-release-db-backup-gate.sh) — fail if no fresh full dump.

**DB rollback:** Restore from daily or release dump (see [`DISASTER_RECOVERY_RUNBOOK.md`](DISASTER_RECOVERY_RUNBOOK.md)) — **owner approval required**.

## nginx / TLS

- Config snapshots historically under `/var/backups/mysaloon/` (site conf names in SEO reports).
- After edit: `nginx -t` then `systemctl reload nginx` (not restart unless required).

## Workers

| Unit | Default policy | Rollback |
| --- | --- | --- |
| `mysaloon-tryon-worker` | **disabled** (embedded in API) | Re-run `deploy-backend.sh` with `MYSALOON_STANDALONE_TRYON_WORKER=0` |
| `mysaloon-hair-aggregation-worker` | **enabled on prod** (2026-11-30 audit) | `systemctl disable --now` only after product sign-off |

## Verification checklist (post-rollback)

- [ ] `GET https://api.mysaloon.uz/health/` → 200
- [ ] `GET https://mysaloon.uz/` → 200
- [ ] Journal `err` 15 min window clean for `mysaloon` / `mysaloon-user`
- [ ] Record SHA pair in ops ticket (FE vs BE)