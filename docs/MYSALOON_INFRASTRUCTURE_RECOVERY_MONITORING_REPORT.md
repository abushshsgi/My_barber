# MySaloon — Infrastructure recovery & monitoring implementation

**Date:** 2026-11-29 (UTC+5)  
**Continues:** `feat/production-infrastructure-hardening` @ `1afcaf3c`  
**Prior audit:** [`MYSALOON_PRODUCTION_INFRASTRUCTURE_HARDENING_REPORT.md`](MYSALOON_PRODUCTION_INFRASTRUCTURE_HARDENING_REPORT.md)  
**Mode:** Repo artifacts + workstation checks only. **No** production deploy, **no** service restart, **no** off-site data transfer, **no** production-derived restore executed in this pass.

---

## Executive summary

| Area | Outcome |
| --- | --- |
| **Isolated PostgreSQL restore** | Docker Compose + verify script + owner authorization gate prepared; **full restore not executed** (blockers below) |
| **Backup hardening** | Release DB gate, artifact taxonomy, off-site procedure, manifest on `pg-backup-once.sh` |
| **Monitoring** | Extended health sweep (HTTP/API/PG/Redis/disk/memory/backup/AI/worker/scheduler) + alert routing template |
| **npm audit (42)** | Triaged by severity, path, and runtime; compatible fix plan **without** `npm audit fix --force` |
| **Hair aggregation worker** | Purpose and policy documented; **not disabled** (production dependency risk) |

---

## 1. Recovery — isolated PostgreSQL environment

### 1.1 Artifacts

| File | Purpose |
| --- | --- |
| [`deploy/vps/recovery/docker-compose.pg-restore-isolated.yml`](../deploy/vps/recovery/docker-compose.pg-restore-isolated.yml) | PG **16** on `127.0.0.1:55432`, ephemeral volume, no link to `mysaloon_db` |
| [`deploy/vps/recovery/pg-isolated-restore-verify.sh`](../deploy/vps/recovery/pg-isolated-restore-verify.sh) | Checksum, `pg_restore -l`, timed restore, migration/table smoke, constraint sample |
| [`deploy/vps/recovery/OWNER_AUTHORIZATION_RESTORE.md`](../deploy/vps/recovery/OWNER_AUTHORIZATION_RESTORE.md) | Mandatory owner sign-off before production-derived data moves |
| [`deploy/vps/POSTGRES_ISOLATED_RESTORE_TEST_PLAN.md`](../deploy/vps/POSTGRES_ISOLATED_RESTORE_TEST_PLAN.md) | VPS `mysaloon_restore_test_*` vs Docker DR paths |

### 1.2 Evidence from prior read-only production audit (`1afcaf3c`)

On VPS **2026-11-29**, release `release-20261128-192013` had `postgres-full.dump` with **valid sha256** and **`pg_restore -l: OK`**. Latest release `release-20261129-143119` is **frontend-only** (no DB dump) — documented in hardening report §3.2.

Daily cron dump **2026-11-29 03:00** ~272 MiB under `/var/backups/mysaloon` — archive readability verified on-server in prior pass (`pg_restore -l` in daily job).

### 1.3 Restore execution this pass

| Step | Result |
| --- | --- |
| Checksum + `pg_restore -l` on production paths | **Not re-run** (SSH not in scope for this pass; prior audit captured OK on full release artifact) |
| Isolated `pg_restore` into test DB | **Blocked** |
| Schema / migration SQL smoke | **Blocked** (depends on restore) |
| Django `manage.py check` against restored DB | **Blocked** |
| Recovery duration measurement | **Blocked** |

### 1.4 Explicit blockers

1. **Owner authorization** — policy requires written approval before copying or loading production-derived dumps off restricted VPS paths ([`OWNER_AUTHORIZATION_RESTORE.md`](../deploy/vps/recovery/OWNER_AUTHORIZATION_RESTORE.md)).
2. **Operator workstation** — Docker not installed; `pg_dump` / `pg_restore` not on PATH (cannot run local Docker drill without tooling install).
3. **Staging safety** — instructions forbid overwriting `mysaloon_hair_staging` or `mysaloon_db`; isolated names only.
4. **Sensitive data** — no production dump copied to git or operator disk in this pass.

### 1.5 Approved next steps (requires authorization)

1. On VPS: `createdb mysaloon_restore_test_YYYYMMDD` → run [`pg-isolated-restore-verify.sh`](../deploy/vps/recovery/pg-isolated-restore-verify.sh) against **latest daily dump** (not production connection switch).
2. Or on approved DR host: `docker compose -f deploy/vps/recovery/docker-compose.pg-restore-isolated.yml up -d` then verify script with owner-approved artifact path.
3. Archive evidence log path in ops ticket (not git).

---

## 2. Backup hardening

### 2.1 Coverage gap (verified baseline)

| Bundle | `postgres-full.dump` | Use |
| --- | --- | --- |
| `release-20261128-192013` | **Yes** | Full recovery + migrate rollback |
| `release-20261129-143119` | **No** | **Frontend rollback only** (`user-dist.tar.gz`) |

Taxonomy: [`deploy/vps/backup/BACKUP_ARTIFACT_TYPES.md`](../deploy/vps/backup/BACKUP_ARTIFACT_TYPES.md).

### 2.2 Repo changes

| Change | Detail |
| --- | --- |
| [`pre-release-backup.sh`](../deploy/vps/pre-release-backup.sh) | Calls [`pg-backup-once.sh`](../deploy/vps/pg-backup-once.sh) when executable |
| [`pg-backup-once.sh`](../deploy/vps/pg-backup-once.sh) | Adds `BACKUP_MANIFEST.json` (`artifact_class: full_recovery`) |
| [`pre-release-db-backup-gate.sh`](../deploy/vps/backup/pre-release-db-backup-gate.sh) | Fails migrate deploy prep if latest release lacks valid full dump / checksum / `pg_restore -l` or daily dump &gt; 26 h |
| [`offsite-encrypted-backup.procedure.md`](../deploy/vps/backup/offsite-encrypted-backup.procedure.md) | restic / rclone crypt / age options — **not activated**, no purchase |

### 2.3 Approval requirements

| Action | Approval |
| --- | --- |
| Copy updated backup scripts to VPS | Ops deploy window |
| Run `pre-release-backup.sh` before next **backend migrate** release | Ops |
| Enable off-site restic timer | **Owner** + bucket credentials |
| Transfer production dumps off VPS | **Owner** (see restore authorization) |

---

## 3. Monitoring

### 3.1 Configuration (not activated)

| Component | Location |
| --- | --- |
| Health sweep (5 min) | [`deploy/vps/monitoring/operator-health-sweep.example.sh`](../deploy/vps/monitoring/operator-health-sweep.example.sh) |
| Thresholds & routing | [`deploy/vps/monitoring/alert-routing.example.env`](../deploy/vps/monitoring/alert-routing.example.env) |
| Install / rollback notes | [`deploy/vps/monitoring/README.md`](../deploy/vps/monitoring/README.md) |
| Deep inventory (monthly) | [`deploy/vps/read-only-production-audit.sh`](../deploy/vps/read-only-production-audit.sh) |

### 3.2 Signal matrix

| Signal | Source | Threshold (default) |
| --- | --- | --- |
| HTTP API | `GET /health/` | status **200** |
| User site | `GET https://mysaloon.uz/` | **200** |
| Admin | `GET https://admin.mysaloon.uz/` | **200/301/302** |
| PostgreSQL | `pg_isready` | `ready` |
| Redis | `redis-cli PING` | `PONG` |
| Disk | `df /` | **≥ 85%** → alert |
| Memory | `MemAvailable` | **&lt; 256 MiB** → alert |
| Swap | used swap | **≥ 1200 MiB** → alert |
| Backup freshness | mtime daily `mysaloon_*.dump` | age **&gt; 26 h** → alert |
| AI failures | `journalctl -u mysaloon` heuristic (1 h) | **&gt; 10** matches → alert |
| Aggregation worker | `journalctl -u mysaloon-hair-aggregation-worker` `err` (1 h) | **&gt; 3** → alert |
| Scheduled publish | SQL overdue `scheduled` &gt; 2 h | **≥ 1** → informational (`SCHED_PUBLISH`; cron still inactive on prod) |

Optional: email (`mailx`) or Telegram when env vars set — default **log-only**.

### 3.3 Activation requirements

Install cron **`/etc/cron.d/mysaloon-health-sweep`** only after owner approves log path and optional alert channels. **No** SaaS agent installed in this pass.

---

## 4. Security — npm audit (42 findings)

**Workstation run:** 2026-11-29, monorepo root — **2 low, 16 moderate, 22 high, 2 critical** (total **42**).  
**Not run:** `npm audit fix --force`.  
**Python:** `pip-audit -r backend/requirements.txt` reported **clean** on prior hardening pass (2026-11-29).

### 4.1 Triage by runtime exposure

| Package / chain | Sev. | Dependency path | Runtime exposure | Fix approach |
| --- | --- | --- | --- | --- |
| **firebase** → @grpc/grpc-js | High | `apps/user` direct dep; mobile uses `@react-native-firebase/*` separately | **User web** FCM/auth paths; not Nitro SSR core | Bump `firebase` on controlled branch; test auth/FCM; **do not** force-downgrade to 9.x |
| **@grpc/grpc-js** (transitive) | High | firebase firestore chain | As above | Resolved by firebase bump when compatible |
| **vitest** / @vitest/mocker | Moderate | `apps/user`, `packages/scanner` devDeps | **CI/dev only** | Bump vitest 3.x patch/minor when lockfile stable |
| **sharp** / libvips / libheif | High/Critical | Transitive (image tooling in build) | **Build-time** (Nitro/webpack), not browser bundle | `npm update sharp` (workspace audit) + rebuild `apps/user` dist; smoke HTTP |
| **brace-expansion** | High | eslint/typescript-estree/workbox transitive | **Tooling** | `npm audit fix` (no `--force`); review lockfile |
| **browserslist** | High | build toolchain | **Build-time** | `npm audit fix` |
| **esbuild** | Moderate | vite/wrangler (admin) | **Dev server** (Windows advisory); prod build uses bundled output | Patch esbuild via audit fix; avoid exposing dev server publicly |
| **miniflare/wrangler** | Various | `apps/admin` | **Dev/edge preview** | Patch when admin deps updated |
| **tar** | High | transitive packaging | **CI/install** | audit fix compatible bumps |
| **tinypool** | Moderate | vitest | Dev only | vitest bump |
| **baseline-browser-mapping** | Moderate | build | Dev/build | `npm audit fix` |

### 4.2 Targeted compatible remediation order

1. **P0:** `npm audit fix` at repo root (no `--force`); commit lockfile diff; run `npm run build:user`.
2. **P0:** Track **sharp** transitive version post-fix; rebuild user Nitro if sharp version changed.
3. **P1:** `firebase` minor upgrade in `apps/user/package.json` + mobile regression (device login, notifications).
4. **P2:** `vitest` patch bump in devDeps only.
5. **P3:** CI artifact: `npm audit --json` + `pip-audit` on schedule (non-blocking).

---

## 5. `mysaloon-hair-aggregation-worker` review

### 5.1 Purpose

Systemd unit [`backend/deploy/mysaloon-hair-aggregation-worker.service`](../../backend/deploy/mysaloon-hair-aggregation-worker.service) runs:

`manage.py run_aggregation_worker --poll-seconds 10 --limit 25`

Polls `ProductAggregationJob` queue and calls `process_pending_aggregation_jobs` ([`backend/hair_advisor/management/commands/run_aggregation_worker.py`](../../backend/hair_advisor/management/commands/run_aggregation_worker.py)).

### 5.2 Permissions & resources

| Item | Value |
| --- | --- |
| User | `mysaloon` (same as API) |
| Env | `/var/www/mysaloon/source/backend/.env` |
| DB access | Django ORM → production `mysaloon_db` (read/write on aggregation tables) |
| CPU niceness | `Nice=10` |
| Restart | `on-failure`, 8 s backoff |
| Coupling | `PartOf=mysaloon.service` — lifecycle tied to API unit file policy |

### 5.3 Production state (read-only audit `1afcaf3c`)

| Observation | Implication |
| --- | --- |
| Unit **enabled, active** since 2026-11-28 | Processes hair product verification aggregation jobs continuously |
| Prior deploy guidance suggested **disable** without sign-off | **Drift** — ops/product must confirm intent |

### 5.4 Policy (this pass)

- **Do not disable** without confirming no backlog on `hair_advisor_productaggregationjob` and no reliance on async aggregation vs in-request threads.
- Health sweep now surfaces **`AGG_WORKER`** journal errors without stopping the unit.
- If owner confirms embedded-only mode: follow [`docs/MYSALOON_PRODUCTION_DEPLOY_REPORT.md`](MYSALOON_PRODUCTION_DEPLOY_REPORT.md) disable steps in a **scheduled** window (out of scope here).

---

## 6. Approval & deployment matrix

| Item | Owner | Ops | Engineering |
| --- | :---: | :---: | :---: |
| Isolated restore drill on VPS | ✓ | ✓ | — |
| Off-site backup pilot | ✓ | ✓ | — |
| Health-sweep cron | ✓ | ✓ | — |
| Merge backup scripts to VPS | — | ✓ | ✓ (PR) |
| `pre-release-db-backup-gate` before migrate | — | ✓ | — |
| npm lockfile audit fixes | — | — | ✓ |
| Disable hair aggregation worker | ✓ | ✓ | consult |

---

## 7. Verification log (this pass)

| Check | Result |
| --- | --- |
| Production service restart | **None** |
| Production DB restore | **None** |
| Off-site upload | **None** |
| Monitoring cron install | **None** |
| New recovery/monitoring/backup artifacts in repo | **Yes** |
| Full isolated restore evidence | **Blocked** — §1.4 |
| npm audit recount | **42** (workstation) |

---

## 8. Artifact index (branch delta after `1afcaf3c`)

```
deploy/vps/recovery/
  docker-compose.pg-restore-isolated.yml
  pg-isolated-restore-verify.sh
  OWNER_AUTHORIZATION_RESTORE.md
deploy/vps/backup/
  BACKUP_ARTIFACT_TYPES.md
  pre-release-db-backup-gate.sh
  offsite-encrypted-backup.procedure.md
deploy/vps/monitoring/
  operator-health-sweep.example.sh  (extended)
  alert-routing.example.env
  README.md
deploy/vps/pg-backup-once.sh       (BACKUP_MANIFEST.json)
docs/MYSALOON_INFRASTRUCTURE_RECOVERY_MONITORING_REPORT.md  (this file)
```

**Sign-off:** Recovery and monitoring **implementation artifacts complete**; production restore and monitoring **activation** await owner authorization.