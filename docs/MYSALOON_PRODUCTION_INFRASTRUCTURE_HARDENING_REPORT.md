# MySaloon — Production infrastructure, security & reliability audit

**Date:** 2026-11-29 (initial), **2026-11-30** (recovery-readiness pass)  
**Branch:** `feat/production-infrastructure-hardening` @ `67798b8d` (+ pass 2 doc delta)  
**Mode:** Read-only production inspection + repo-only hardening artifacts. **No** deploy, merge, service restarts, or production data changes.

---

## Executive summary

Production VPS (`mysaloon`, single node) is **healthy**: core services active, API/user HTTP 200, Redis/PostgreSQL reachable, TLS certificates valid, daily PostgreSQL backups succeeding. Gaps: **release bundles** after frontend-only deploys may omit `postgres-full.dump`; **no verified off-site encrypted backup**; **no automated external monitoring**; **TypeScript baseline (91 errors)** unchanged; **npm audit** reports **42** advisories (mostly dev/transitive; targeted bumps needed). **Operational risk:** `mysaloon-hair-aggregation-worker.service` is **enabled and running** despite prior release guidance to keep it disabled without ops sign-off.

---

## 1. Verified infrastructure inventory

Evidence: SSH read-only script run **2026-11-29T14:31:15Z** ([`deploy/vps/read-only-production-audit.sh`](../deploy/vps/read-only-production-audit.sh)), plus public HTTP checks.

| Layer | Detail | Status |
| --- | --- | --- |
| **Host** | Ubuntu VPS, uptime ~5 days, load ~0.11 | OK |
| **Disk `/`** | 59 GiB total, **39%** used (~35 GiB free) | OK |
| **Memory** | 3.8 GiB RAM, **~2.6 GiB available**; swap **478 MiB** used | OK (watch swap) |
| **Nginx** | `nginx -t` **syntax ok**; warn: *protocol options redefined* on `mysaloon-user.conf:32-33` | OK with cleanup |
| **TLS** | certbot timer active; certs for `www.mysaloon.uz`, `api.mysaloon.uz`, `admin.mysaloon.uz` expiring **2027-01-31 … 2027-02-05** (~62–68 days remaining) | OK |
| **User frontend** | Nitro `mysaloon-user.service` → `127.0.0.1:3000`; git `7c22e117`; `deployed-sha` matches | OK |
| **Backend API** | Daphne `mysaloon.service` → `127.0.0.1:8000`; git `3caad448` | OK (FE/BE SHA split by design this release) |
| **PostgreSQL** | **16.15**, localhost `:5432` | OK |
| **Redis** | `PONG`, localhost `:6379` | OK |
| **Media** | `/var/www/mysaloon/source/backend/media` **~18 MiB** (size only; not in daily dump) | Document gap |
| **Paths** | FE repo `/opt/mysaloon/Mybarber`; BE `/var/www/mysaloon/source`; venv `/var/www/mysaloon/venv` | Matches deploy scripts |

**Live HTTP (operator workstation, 2026-11-29):**

| Check | Result |
| --- | --- |
| `GET https://api.mysaloon.uz/health/` | **200** — `ok: true`, Redis realtime ready |
| `GET https://mysaloon.uz/` | **200** |
| `GET https://mysaloon.uz/version.json` | `buildId` **`7c22e11`** |

**systemd units (mysaloon\*):**

| Unit | State |
| --- | --- |
| `mysaloon.service` | enabled, **active** |
| `mysaloon-user.service` | enabled, **active** |
| `mysaloon-tryon-worker.service` | **disabled** |
| `mysaloon-hair-aggregation-worker.service` | **enabled, active** (since 2026-11-28 15:50 +05) |

**Journal errors (24 h):** none at `err` level for `mysaloon` / `mysaloon-user`.

---

## 2. Deployment & SSL automation

| Artifact | Role |
| --- | --- |
| [`deploy/vps/deploy-backend.sh`](../deploy/vps/deploy-backend.sh) | `git pull`, migrate, try-on worker policy, restart API |
| [`deploy/vps/deploy-frontends.sh`](../deploy/vps/deploy-frontends.sh) | Nitro build, certbot dir, nginx snippets |
| [`deploy/vps/pre-release-backup.sh`](../deploy/vps/pre-release-backup.sh) | Release dir under `/var/lib/mysaloon/backups/` |
| [`.github/workflows/deploy-vps.yml`](../.github/workflows/deploy-vps.yml) | CI deploy when `VPS_*` vars set |
| **certbot.timer** | Renewals scheduled (last run ~3 h before audit) |

SSL renewal path uses `/var/www/certbot` ACME webroot per nginx configs in [`deploy/vps/nginx/`](../deploy/vps/nginx/).

---

## 3. Backup & disaster recovery readiness

### 3.1 Daily automation (verified on server)

| Item | Value |
| --- | --- |
| Cron | `/etc/cron.d/mysaloon-backup` — **03:00** daily as `postgres` |
| Script | `/usr/local/bin/mysaloon-backup.sh` (23 lines) |
| Output | `/var/backups/mysaloon/mysaloon_YYYY-MM-DD_HH-MM-SS.dump` (**~272 MiB** each) |
| Retention | **90 days** (`find … -mtime +89 -delete`) |
| Verification | `pg_restore -l` after each dump |
| Latest success | **2026-11-29 03:00** (log lines through 2026-11-29) |
| Total size | **~8.6 GiB** under `/var/backups/mysaloon` |

**Note:** Daily job uses **`/usr/lib/postgresql/17/bin/pg_dump`** against server **PostgreSQL 16.15**. Client newer than server is usually acceptable; document and prefer `postgresql-client-16` for parity.

### 3.2 Release bundles (`/var/lib/mysaloon/backups/release-*`)

| Directory | `postgres-full.dump` | `user-dist.tar.gz` | Notes |
| --- | --- | --- | --- |
| `release-20261128-192013` | **Yes** (~272 MiB), sha256 sidecar | Yes | Verified in prior SEO deploy report |
| `release-20261129-143119` (latest) | **No** | Yes (~36 MiB) | Frontend-only deploy; DB backup **not** in bundle |

**Gap:** [`pre-release-backup.sh`](../deploy/vps/pre-release-backup.sh) on `main` does not call PostgreSQL dump (docs referenced `pg-backup-once.sh` which was **not in repo**). **Isolated fix on this branch:** add [`pg-backup-once.sh`](../deploy/vps/pg-backup-once.sh) and wire it into `pre-release-backup.sh`.

### 3.3 Roles, globals, media

| Coverage | Status |
| --- | --- |
| Full DB (`pg_dump -Fc`) | Daily + some release dirs |
| Globals / roles | Partial in manual `pg-backup-once.sh` (non-fatal stderr on roles historically) |
| Django media | **Not** in dump; **18 MiB** on disk — rebuild from object storage / re-upload if lost |
| Off-site encrypted copy | **Not verified** — no upload performed (per authorization) |

### 3.4 Isolated restore test

See [`deploy/vps/POSTGRES_ISOLATED_RESTORE_TEST_PLAN.md`](../deploy/vps/POSTGRES_ISOLATED_RESTORE_TEST_PLAN.md). **Not executed** in this pass.

### 3.5 Encrypted off-site options (proposal only)

| Option | Pros | Cons |
| --- | --- | --- |
| **restic → S3/R2/B2** | Deduplication, encryption at rest, retention policies | Requires bucket + key management |
| **rclone crypt remote** | Simple wrap of existing dump files | No dedup; operator manages lifecycle |
| **age + scp to second VPS** | Minimal cost | Manual rotation; weak audit trail |

Recommended: **restic** nightly on latest daily dump + weekly release bundle metadata; **do not** enable until owner supplies bucket and credentials.

---

## 4. Dependency security audit

### 4.1 Python (`pip-audit -r backend/requirements.txt`)

**Result:** **No known vulnerabilities** reported (2026-11-29, workstation run).

Production exposure: Django, Daphne, `channels-redis`, Pillow, etc. — track via `pip-audit` in CI (read-only job).

### 4.2 npm (`npm audit`, monorepo root)

**Summary:** **42 vulnerabilities** — 2 low, 16 moderate, 22 high, 2 critical.

| Family | Severity | Production exposure | Recommended action |
| --- | --- | --- | --- |
| **firebase / @grpc/grpc-js** | High | **Mobile** (`firebase` dep) — not Nitro user SSR path | Pin firebase upgrade on **mobile-only** branch; regression test FCM/auth |
| **vitest / @vitest/mocker** | Moderate | **Dev/CI only** | Bump vitest in devDeps when runner stable; no prod |
| **sharp / libvips / libheif** | High/Critical | **Build-time** (image pipeline); not browser | Bump `sharp` on controlled branch; rebuild Nitro dist |
| **brace-expansion, tar, etc.** | High | Transitive tooling | `npm audit fix` **without** `--force`; review lockfile diff |

**Explicitly not run:** `npm audit fix --force`, framework majors.

### 4.3 Targeted fix plan (compatible)

1. **P0:** `sharp` minor/patch bump + user `npm run build` + smoke `curl` health (no Scanner/Morf feature edits).
2. **P1:** Align duplicate `@types/react` hoisting (fixes ~12 UI Slot errors) — separate from infrastructure branch.
3. **P2:** Firebase SDK minor on `apps/mobile` only with device login smoke.

---

## 5. TypeScript quality (`apps/user`)

**Baseline:** [`docs/mysaloon-v3-qa/typescript-baseline.txt`](mysaloon-v3-qa/typescript-baseline.txt) — **91 errors** (documented across V3/SEO releases).

**Re-measurement this pass:** not re-run (`tsc` requires installed tree in worktree); **no file edits** on branches owned by Content Studio / Scanner agents.

| Category | ~Count | Severity | Runtime impact |
| --- | ---: | --- | --- |
| **Scanner / Hair Advisor / Morf AI** | 28 | Medium | Low — builds pass; edge types for `HairScan`, barcode reader |
| **Chat** | 6 | Low | Low — missing `avatarUrl` on types |
| **UI / shadcn duplicate React types** | 12 | Low | Low — duplicate `@types/react` paths |
| **Routes / booking / explore** | 18 | Medium | Low–medium — mostly strictness |
| **`__root` errorComponent** | 1 | Medium | Low until error boundary hit |
| **Mock data / tests** | 6 | Low | None in prod |
| **vite.config** | 2 | Low | Dev only |
| **Other libs (SEO, wallet, settings)** | 18 | Mixed | Low |

**Incremental remediation plan (do not block infra merges):**

1. **Wave A:** Hoist single `@types/react` version (root `overrides`) — expect −10–15 errors.
2. **Wave B:** Extend `HairScan` / scanner API types from OpenAPI or backend serializers — Scanner agent ownership.
3. **Wave C:** `errorComponent` typing for TanStack Router — one file.
4. **Wave D:** Enable `tsc --noEmit` in CI as **non-blocking** report artifact until &lt; 20 errors.

---

## 6. Monitoring gaps & proposals

**Existing:**

- Django [`/health/`](../backend/config/urls.py) with Redis payload.
- Admin UI “Xato monitoring” for Morph AI (application-level, not infra).
- Manual evidence in deployment reports.

**Gaps:**

| Signal | Current | Gap |
| --- | --- | --- |
| HTTP availability | Ad-hoc curl | No 5 min external probe / paging |
| 5xx rate | nginx logs | No aggregation or alert |
| Disk / memory | Manual SSH | No threshold alerts (**85%** disk not wired) |
| Backup freshness | Log file | No alert if &gt; 26 h |
| AI provider / budget | App analytics partial | No unified budget burn alert |
| Scheduled publishing | Content Studio scheduler **inactive** on prod | N/A until cron approved |
| PostgreSQL / Redis | health endpoint | No deep checks (connections, replication) |

**Proposal (not activated):** [`deploy/vps/monitoring/operator-health-sweep.example.sh`](../deploy/vps/monitoring/operator-health-sweep.example.sh) — local cron logging + `ALERT` lines; optional future hook to email/Telegram. Reuse **certbot.timer**, **daily backup log**, and **`/health/`** — no new SaaS without approval.

---

## 7. Security findings (actual)

| ID | Finding | Risk | Mitigation |
| --- | --- | --- | --- |
| S1 | Latest **release** backup lacks PostgreSQL dump | **Medium** | Merge `pg-backup-once.sh` + updated `pre-release-backup.sh`; always run before migrate deploys |
| S2 | **No off-site** encrypted backup | **High** (DR) | Owner-approved restic/rclone (§3.5) |
| S3 | **8.6 GiB** local backups on same disk as DB | **Medium** | Off-site + monitor disk; retention already 90 d |
| S4 | `mysaloon-hair-aggregation-worker` **enabled** | **Medium** | Confirm intended; else disable per HA release policy |
| S5 | nginx **ssl protocol redefined** warning | **Low** | Dedupe `listen … http2` / ssl options in enabled site files |
| S6 | npm **sharp/grpc** advisories | **Medium** (supply chain) | Targeted bumps + rebuild (§4.3) |
| S7 | Media **not** in DB backup | **Low** | Include in off-site sync or document RPO for uploads |

No credentials exposed; `.env` not read.

---

## 8. Prioritized improvements

| Priority | Item | Owner | Deploy/rollback |
| --- | --- | --- | --- |
| **P0** | Merge pre-release PostgreSQL bundle (`pg-backup-once.sh`) | Ops | Rollback: revert script only; no prod change until next backup run |
| **P0** | Run **isolated restore test** once | Ops | Drop test DB only |
| **P1** | Enable health-sweep cron (example script) | Ops | Remove cron line to rollback |
| **P1** | Off-site encrypted backup pilot | Owner + Ops | Disable timer; delete remote repo |
| **P2** | Fix nginx ssl duplicate directive warning | Ops | `nginx -t` + `reload` (requires change window) |
| **P2** | Review hair aggregation worker enablement | Product/Ops | `systemctl disable` if unintended |
| **P2** | `sharp` / devDeps npm patches | Engineering | Redeploy frontend dist if sharp in build path |
| **P3** | TS Wave A (`@types/react` overrides) | Engineering | Purely CI/typecheck |
| **P3** | Add read-only `pip-audit` + `npm audit` CI artifacts | Engineering | No runtime effect |

---

## 9. Operational risks

1. **Single-node VPS** — no hot standby; DR depends on backups + manual rebuild.
2. **FE/BE SHA divergence** — acceptable for frontend-only releases; document before backend migrations.
3. **Swap usage** (~478 MiB) — may spike under try-on/AI load; monitor with health-sweep.
4. **Disk growth** — backup dir 8.6 GiB + 39% root usage; trend OK but off-site needed before disk pressure.
5. **Content Studio / Scanner** — no changes in this branch; parallel agent work unaffected.

---

## 10. Deployment & rollback requirements (when adopting repo changes)

| Change | Requirement |
| --- | --- |
| `pre-release-backup.sh` + `pg-backup-once.sh` | Copy to VPS on next **authorized** deploy; run once manually in dry-run dir; verify `postgres-full.dump` + sha256 |
| Health-sweep script | `chmod 750`, log file `640`, cron as root; **no** service restart |
| Off-site backup | Separate runbook; test restore before trusting |
| nginx ssl cleanup | `nginx -t` then `systemctl reload nginx` — schedule low-traffic window |

---

## 11. Isolated artifacts on this branch

| File | Purpose |
| --- | --- |
| [`deploy/vps/read-only-production-audit.sh`](../deploy/vps/read-only-production-audit.sh) | Repeatable inventory |
| [`deploy/vps/pg-backup-once.sh`](../deploy/vps/pg-backup-once.sh) | Release-dir PostgreSQL dump |
| [`deploy/vps/pre-release-backup.sh`](../deploy/vps/pre-release-backup.sh) | Calls pg backup when present |
| [`deploy/vps/POSTGRES_ISOLATED_RESTORE_TEST_PLAN.md`](../deploy/vps/POSTGRES_ISOLATED_RESTORE_TEST_PLAN.md) | DR drill |
| [`deploy/vps/monitoring/operator-health-sweep.example.sh`](../deploy/vps/monitoring/operator-health-sweep.example.sh) | Monitoring proposal |

---

## 12. Verification log

| Step | Result |
| --- | --- |
| VPS SSH read-only audit | **Completed** 2026-11-29, **re-run 2026-11-30T06:07:59Z** |
| Production service restarts | **None** |
| Production DB restore | **None** |
| Off-site upload | **None** |
| `pip-audit` | **Clean** on 2026-11-29 pass |
| `npm audit` | **42 issues** — documented (recount 2026-11-30) |
| TypeScript | **91 baseline** — unchanged, not modified |

---

## 13. Pass 2 — recovery readiness (2026-11-30)

### 13.1 Daily PostgreSQL backup & retention (verified on VPS)

| Item | Evidence (2026-11-30) |
| --- | --- |
| Cron | `/etc/cron.d/mysaloon-backup` → **03:00** daily as `postgres` |
| Script | `/usr/local/bin/mysaloon-backup.sh` — `pg_dump -Fc mysaloon_db`, `pg_restore -l` gate, **90 d** retention (`mtime +89`) |
| Latest success | **`mysaloon_2026-11-30_03-00-01.dump`** (~**274 MiB**); log line `Backup muvaffaqiyatli` |
| Streak | Continuous daily success logged **2026-11-11 → 2026-11-30** (20 consecutive days in tail) |
| Archive readability | `pg_restore -l` on **2026-11-30** dump → **OK** (archive header `2026-11-30 03:00:01 +05`) |
| Total local size | **`/var/backups/mysaloon` ~8.9 GiB** (39% root disk used) |

### 13.2 Release bundle checksums

| Bundle | `postgres-full.dump` | sha256 | `pg_restore -l` |
| --- | --- | --- | --- |
| `release-20261128-192013` | **272 MiB** | **`postgres-full.dump.sha256` OK** | OK (prior pass) |
| `release-20261129-143119` (latest) | **Absent** | — | Frontend-only rollback |

### 13.3 Isolated restore & owner approval

- Environment prepared: [`docker-compose.pg-restore-isolated.yml`](../deploy/vps/recovery/docker-compose.pg-restore-isolated.yml), [`pg-isolated-restore-verify.sh`](../deploy/vps/recovery/pg-isolated-restore-verify.sh).
- **Production-derived restore not executed** — awaits owner sign-off per [`OWNER_AUTHORIZATION_RESTORE.md`](../deploy/vps/recovery/OWNER_AUTHORIZATION_RESTORE.md).

### 13.4 RPO / RTO (evidence-based)

| Metric | Value | Confidence |
| --- | --- | --- |
| **RPO** | ≤ **~24 h** DB (daily 03:00); **~8 h** at audit time since last dump | **Measured** backup schedule + success |
| **RPO media** | Unbounded vs cron — media **not** in dump | **Documented gap** |
| **RTO** | **30–90 min** service rollback; **1–3 h** est. full `pg_restore` on same VPS | **Estimated** — no timed drill |
| Runbooks | [`DISASTER_RECOVERY_RUNBOOK.md`](../deploy/vps/recovery/DISASTER_RECOVERY_RUNBOOK.md), [`ROLLBACK_RUNBOOK.md`](../deploy/vps/recovery/ROLLBACK_RUNBOOK.md) | Repo-ready |

### 13.5 systemd recovery behavior (verified)

| Unit | `Restart` | `RestartUSec` | `NRestarts` (since boot) |
| --- | --- | --- | --- |
| `mysaloon.service` | **always** | 5 s | 0 |
| `mysaloon-user.service` | **always** | 3 s | 0 |
| `mysaloon-hair-aggregation-worker` | **on-failure** | 8 s | 0; `PartOf=mysaloon.service` |

Journal `err` (24 h): **none** for API and user Nitro.

### 13.6 Production security (no credential exposure)

- Public checks 2026-11-30: API `/health/` **200** (~0.74 s), user/admin **200**; Redis realtime ready in JSON payload.
- TLS: certbot certs **61–67 d** remaining; nginx `syntax ok` (ssl listen redefine warn only).
- `.env` / DB passwords **not** read or logged.

### 13.7 Worker & queue (read-only SQL)

`hair_advisor_productaggregationjob`: **0 pending**; **2** rows stuck in **`processing`** since **2026-11-19** (ids 2–3); **1** `done`. Investigate on next backend ops window — not auto-reset in this pass.

### 13.8 npm audit (42) — exploitability snapshot

No `npm audit fix --force`. **42** (2 low, 16 moderate, 22 high, 2 critical). High/critical chains (**sharp**/libvips/libheif, **firebase**→grpc) are **build-time or client SDK** — not nginx edge; practical exploitability **low–medium** without attacker supplying malicious images or compromising build host. **firebase** grpc advisory CVSS 7.4 requires **high attack complexity** per advisory metadata.

### 13.9 Off-site & external monitoring

- Encrypted off-site: options in [`offsite-encrypted-backup.procedure.md`](../deploy/vps/backup/offsite-encrypted-backup.procedure.md) — **not activated**.
- External uptime matrix: [`EXTERNAL_UPTIME_OPTIONS.md`](../deploy/vps/monitoring/EXTERNAL_UPTIME_OPTIONS.md); VPS sweep [`operator-health-sweep.example.sh`](../deploy/vps/monitoring/operator-health-sweep.example.sh) — **not installed**.

**Sign-off:** Pass 2 **complete**; isolated restore drill and RTO measurement **blocked on owner authorization** only.