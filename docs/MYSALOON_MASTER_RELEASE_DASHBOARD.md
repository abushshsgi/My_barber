# MySaloon — Master Release Dashboard

**Coordinator:** Principal release engineering pass  
**Date:** 2026-11-30 (UTC+5)  
**Coordination branch:** `integration/multi-agent-release-dashboard`  
**Base coordination commit:** `8697a51b` → `a07c6707` (dashboard publish) → **this commit**  
**Mode:** Read-only production + repo audit. **No** deploy, merge, force-push, or prod DB writes.

---

## 1. Production inventory (VPS read-only, 2026-11-30)

| Artifact | Live SHA / ID | GitHub `main` | Delta vs `main` (`9c241828`) |
| --- | --- | --- | --- |
| **User frontend (Nitro :3000)** | **`7c22e117`** | `9c241828` | Behind — SEO/docs commits not on VPS |
| **User `buildId` / `version.json`** | **`7c22e11`** built `2026-11-29T09:31:41Z` | — | Matches git short SHA |
| **Admin frontend** | **`7c22e117`** (mono-repo) | same | Behind |
| **Barber frontend** | **`7c22e117`** (mono-repo) | same | Behind |
| **Django API (:8000)** | **`3caad448`** | `9c241828` | **Split-brain** — API older than user FE |
| **`/var/lib/mysaloon/deployed-sha`** | **`7c22e117`** | — | Tracks user, not API |
| **Private media RC** | **Not deployed** | `0b533658` on RC branch | Security delta not live |

### 1.1 Service & platform health

| Check | Result |
| --- | --- |
| `mysaloon.service` | **active** (VPS SSH 2026-11-30) |
| `mysaloon-user.service` | **active** |
| `GET https://api.mysaloon.uz/health/` | **200** — Redis ping, channel layer, cache **ready** (re-check 2026-11-30) |
| `GET https://mysaloon.uz/version.json` | **200** — `buildId` **`7c22e11`**, `builtAt` **2026-11-29T09:31:41Z** |
| Redis `PONG` | **OK** |
| Git on VPS | FE **`/opt/mysaloon/Mybarber`** = BE tree **split** — API **`/var/www/mysaloon/source`** |

### 1.2 PostgreSQL migrations on production (applied)

| App | Latest applied | Train migrations **not** on prod |
| --- | --- | --- |
| `hair_advisor` | **`0004`** `_hairscan_recognition_meta` | **`0005_ingredient_intelligence`** (Train B) |
| `content_seo` | **`0005`** | `0006+` (Train D) |
| `ai` | **`0037_tryontask`** | **`0038_morphaigenerationentry_favorite`** (Train C) |

### 1.3 Backups & automation

| Item | Value |
| --- | --- |
| Cron | Daily **03:00** — `/etc/cron.d/mysaloon-backup` |
| Latest dump | **`mysaloon_2026-11-30_03-00-01.dump`** (~272 MiB) |
| Retention | 90 days under `/var/backups/mysaloon` |
| Train A pre-deploy | Owner must run `deploy/vps/pre-release-backup.sh` before private-media deploy |

**Recorded production SHAs are authoritative for live behavior.** Git branch tips alone do **not** imply deployment.

---

## 2. Canonical branch registry (post-`git fetch`, 2026-11-30)

| Train | Role | Branch / ref | Tip SHA | vs prior coordinator doc |
| --- | --- | --- | --- | --- |
| — | GitHub production target | `origin/main` | **`9c241828`** | unchanged |
| **0** | **Main CI recovery** | `main` | `9c241828` | **Still red** — see §5 |
| **A** | Private media security | `release/private-media-security-rc` | **`0b533658`** | Was `9f32f941` — staging smoke + report |
| **B₀** | HA recovered user | `integration/recovered-clean-ha-user-rc` | **`62e71519`** | unchanged |
| **B₁** | HA extended fullstack | `integration/clean-hair-advisor-user-rc` | **`fffb84f1`** | Was `b40b59b3` |
| **C₀** | Morf recovered | `integration/recovered-clean-morf-lifecycle-rc` | **`bc0e9b1d`** | unchanged |
| **C₁** | Morf extended UX | `integration/clean-morf-lifecycle-rc` | **`7cb4bc21`** | unchanged |
| **D** | Content Studio P0 | `feat/admin-content-studio-p0` | **`57d453ae`** | E2E still red @ tip |
| **E** | Infrastructure | `feat/production-infrastructure-hardening` | **`67798b8d`** | unchanged |
| — | Coordination docs | `integration/multi-agent-release-dashboard` | **`a07c6707`** + this commit | Was `8697a51b` at task start |
| ⚠ | Poisoned ref | `fix/private-media-authorization` (local) | `c623ddfb` | **Never push** |
| ✓ | Remote security fix | `origin/fix/private-media-authorization` | `d7aa3c27` | |

---

## 3. Release acceptance status (allowed values only)

| Train | Candidate SHA | Status | Tests passed | Tests failed / skipped | CI (exact SHA) | Blocker summary |
| --- | --- | --- | --- | --- | --- | --- |
| **Main CI** | `9c241828` | **BLOCKED** | — | Backend discovery **ImportError** `accounts/tests`; frontend `setup-node` fail | [#1490](https://github.com/abushshsgi/My_barber/actions/runs/46249019380) @ `9c241828` | No green `main` — **release sequence gate #1** |
| **A Security** | `0b533658` | **READY FOR OWNER APPROVAL** | `media_store.tests` **38/38** local (2026-11-30, ~41s on primary worktree); staging smoke in RC report | Redis multi-proc soak **not** re-run this pass; synthetic authorized HTTP on prod **not** re-run; no VPS RC deploy | No workflow on RC branch | Owner sign-off + coordinated FE/BE deploy plan; prod still unsigned media |
| **B₀ HA user** | `62e71519` | **QA IN PROGRESS** | Prior pass: media 25 + HA subset | Full unified gate not re-run @ coordinator | None on SHA | Superseded for review by **B₁** unless minimal merge wanted |
| **B₁ HA unified** | `fffb84f1` | **QA IN PROGRESS** | HA report: 71/73 Django, Playwright 6/6, resolver 6/6 | User vitest **8 fail** (non-HA); mobile `tsc` fail; **no device QA**; PG CI workflow not green on tip | Branch push only | **Not** silently approved — extended admin+mobile scope needs owner review |
| **C₀ Morf** | `bc0e9b1d` | **QA IN PROGRESS** | Prior: 23 lifecycle + media | Browser/mobile E2E incomplete | None | Baseline for security review |
| **C₁ Morf UX** | `7cb4bc21` | **QA IN PROGRESS** | `media_store` diff vs RC **empty** | No live provider / device soak; charging not audited this pass | None | Client-heavy delta only |
| **D Content Studio** | `57d453ae` | **BLOCKED** | PG unit paths green on earlier SHAs per report | **Content Studio E2E fail** @ tip | [#46280980362](https://github.com/abushshsgi/My_barber/actions/runs/46280980362) @ `57d453ae` | P0 lifecycle not green — **no P1/P2** |
| **E Infra** | `67798b8d` | **QA IN PROGRESS** | VPS audit documented | TS baseline 91 err; off-site backup gap | N/A | Ops approval for prod config changes |

---

## 4. CI status matrix (by exact SHA)

| SHA | Branch / context | Workflow | Run | Conclusion | Notes |
| --- | --- | --- | --- | --- | --- |
| `9c241828` | `main` | CI | [46249019380](https://github.com/abushshsgi/My_barber/actions/runs/46249019380) | **failure** | Backend: `accounts/tests` ImportError (reproduced locally); frontend: `setup-node` failed |
| `9c241828` | `main` | Deploy VPS | [46249019392](https://github.com/abushshsgi/My_barber/actions/runs/46249019392) | skipped | Docs push |
| `7c22e117` | (prod user) | CI | [46247714698](https://github.com/abushshsgi/My_barber/actions/runs/46247714698) | failure | Historical |
| `57d453ae` | `feat/admin-content-studio-p0` | Content Studio E2E | [46280980362](https://github.com/abushshsgi/My_barber/actions/runs/46280980362) | **failure** | Train D blocker |
| `0b533658` | `release/private-media-security-rc` | CI | — | not triggered | `ci.yml` = `main` + PR only |
| `fffb84f1` / `bc0e9b1d` / `62e71519` | integration | — | — | none | Owner: scoped workflows or PR to trigger |

**Main CI recovery agent:** Tracked as **BLOCKED** until a fix SHA lands on `main` with green run [#1490](https://github.com/abushshsgi/My_barber/actions/runs/46249019380)-equivalent. **No fix commit on `origin/main` as of 2026-11-30.**

---

## 5. Main CI failure (verified baseline)

| Job | Failure | Evidence |
| --- | --- | --- |
| `backend` | Test discovery | `ImportError: 'tests' module incorrectly imported from .../backend/accounts/tests` |
| `frontend-user` | Tooling | `actions/setup-node@v4` **failure** before `npm ci` |

**Local reproduction:** `git checkout 9c241828` in coordination worktree → same `ImportError` on Django `manage.py test ai accounts …`.

**Classification:** **Not harmless** — blocks every train merge to `main`. Dedicated Main CI recovery agent owns the fix; coordinator does not implement.

---

## 6. Cross-train dependency & overlap matrix

### 6.1 Migration compatibility (merge order if all approved)

| Order | Migration | Trains | Conflict with prod? |
| --- | --- | --- | --- |
| 1 | (none new) | **A** — code only vs `main` | No |
| 2 | `hair_advisor/0005` | **B** | **Yes** — must run migrate on deploy |
| 3 | `ai/0038` | **C** | **Yes** |
| 4 | `content_seo/0006+`, `accounts/0027` | **D only** | **Independent** — do not mix into B/C integrations |

**Production today:** stops at HA `0004`, AI `0037` — deploying B or C requires **planned migrate + rollback dump**.

### 6.2 High-risk shared files

| Path | Trains touching | Conflict rule |
| --- | --- | --- |
| `backend/media_store/**` | **A**, (forbidden in dirty Morf) | **A wins** — C₀/C₁ verified empty diff vs RC |
| `backend/ai/serializers.py` | **A**, **C** | Resolved on clean C — RC signing + favorites |
| `backend/hair_advisor/**` | **B** | No D overlap on clean refs |
| `packages/shared/**` | **B**, **C** | Separate exports; verify import graph in PR |
| `apps/user/src/lib/api-proxy.server.ts` | **A**, SEO on `main` | Coordinated deploy for A |
| `.github/workflows/ci.yml` | **Main CI**, **D** | D must not weaken auth throttles |

### 6.3 Ancestry guards

| Ref | Contains `57d453ae` (CS P0)? | Contains `58f87ab9` weak media rollback? |
| --- | --- | --- |
| `62e71519`, `fffb84f1` | **No** | **No** |
| `bc0e9b1d`, `7cb4bc21` | **No** | **No** |
| `feat/hair-advisor-user-mobile-integration` | Shared history / CI commits | Risk |
| `feat/morf-ai-generation-backend` | CI stack ancestry | **Yes** (`58f87ab9`) |
| `fix/private-media-authorization` @ `c623ddfb` | — | **Yes** — poisoned |

---

## 7. Train-specific coordinator verdict

### Train A — `0b533658`

- **Preserve:** `private_auth.py`, `private_signing.py`, grant cache, Nitro private prefix deny.
- **Verified this pass:** `media_store.tests` **38/38 OK** on primary worktree @ `0b533658`.
- **Still required:** Owner approval, VPS/Railway coordinated deploy, Redis shared-cache smoke on staging, mobile store soak (documented risk in RC report).
- **Rollback:** Revert to pre-RC SHAs; keep `2026-11-30` PG dump.

### Train B — `fffb84f1` vs `62e71519`

- **Extended diff:** +35 commits/files from baseline — admin parvarish studio, mobile intelligence UI, workflow `hair-advisor-postgres.yml`, completion fixes (`2ea3df22`).
- **`media_store`:** No changes vs RC in extended tip (verified).
- **Explicit non-approval:** Extended branch is **not** auto-safe — mobile TS debt, vitest noise, missing physical scanner, PG CI not proven @ `fffb84f1`.
- **Recommendation:** Owner chooses **B₀** (minimal user path) vs **B₁** (fullstack) after reviewing `MYSALOON_HAIR_ADVISOR_UNIFIED_RELEASE_REPORT.md`.

### Train C — `7cb4bc21` vs `bc0e9b1d`

- **Extended:** client-only (+1069 LOC web/mobile) atop `bc0e9b1d`; `media_store` unchanged.
- **Requires:** `0038` migrate, lifecycle regression, billing/charging review (not run here).

### Train D — `57d453ae`

- **Independent** — E2E red @ branch tip. Do not merge CS ancestry into B/C.

### Train E — `67798b8d`

- **Isolated** — see `MYSALOON_PRODUCTION_INFRASTRUCTURE_HARDENING_REPORT.md`. Hair aggregation worker **enabled on prod** (flagged risk).

---

## 8. Agent ownership (do not duplicate work)

| Agent / worktree | Branch @ SHA | Ports | Current task | Latest result | Next action |
| --- | --- | --- | --- | --- | --- |
| **Release coordinator** | `integration/multi-agent-release-dashboard` | 3011 / 8011 | Dashboard + gates | This document | Commit; monitor CI fix |
| **Main CI recovery** | (unassigned branch) | — | Fix `accounts/tests` discovery + CI Node | **BLOCKED** on `main` | Land fix SHA; green CI |
| **Private media / Train A** | `release/private-media-security-rc` @ `0b533658` | Primary 3010 / 8010 | Owner staging | 38/38 tests | Owner approval |
| **Hair Advisor unified** | `My_barber_integration_hair_advisor_unified` @ `fffb84f1` | 3012 / **8003** | Extended QA | Report lineage `2ea3df22` → tip `fffb84f1`; **dirty** `routeTree.gen.ts`, `package-lock.json` | Device + PG CI; commit or stash WIP before push |
| **Morf lifecycle** | `My_barber_integration_clean_morf_lifecycle` @ `7cb4bc21` | 3013 / 8013 | UX lifecycle | 23 tests (prior) | E2E + owner review |
| **Admin studio (source)** | `feat/hair-advisor-admin-studio` @ `8ae7aec2` | 3014 / 8014 | Admin features | Integrated into B₁ | Stay out of B₀ |
| **Content Studio** | `feat/admin-content-studio-p0` @ `57d453ae` | (agent) | E2E fix | Run 46280980362 fail | Fix lifecycle @ tip |
| **Infrastructure** | `feat/production-infrastructure-hardening` @ `67798b8d` | — | Ops hardening | VPS audit 2026-11-29 | Owner ops sign-off |

**Primary repo:** `My_barber` @ `0b533658` — reserved for Train A verification; untracked QA sqlite only.

**Open PRs:** [#9](https://github.com/abushshsgi/My_barber/pull/9) (stale UI branch) — **not** a release train.

---

## 9. Release sequence (re-evaluated 2026-11-30)

| Priority | Item | Rationale |
| --- | --- | --- |
| **1** | **Main CI green** | Hard blocker for any merge |
| **2** | **Train A** to staging → owner → prod | Security urgency; prod API/FE not on RC |
| **3** | **Train B** (`B₀` or owner-approved `B₁`) | Depends on A on `main`; requires `0005` migrate |
| **4** | **Train C** after A (+ B if serializer overlap retest) | Requires `0038` migrate |
| **5** | **Train D** | Independent when E2E green — may parallelize after CI fix if gates pass |
| **∞** | **Train E** | Parallel; no merge coupling |

Content Studio **must not** jump ahead of P0 E2E green.

---

## 10. Owner approval checklist (stop line)

- [ ] **Main CI** green on recorded fix SHA (not `9c241828`).
- [ ] Fresh PG backup ≤ 24h (`mysaloon_2026-11-30_03-00-01.dump` or newer).
- [ ] **Train A:** Owner signs RC report; staging Redis grant smoke; deploy order FE→BE documented.
- [ ] **Train B:** Choose `62e71519` vs `fffb84f1`; device scanner evidence; migrate `0005` plan.
- [ ] **Train C:** Choose `bc0e9b1d` vs `7cb4bc21`; migrate `0038`; Morf E2E + charging check.
- [ ] **Train D:** Content Studio E2E green @ `57d453ae` or successor SHA.
- [ ] **Train E:** Explicit approval for any prod systemd/nginx change.
- [ ] **No** push from `fix/private-media-authorization` @ `c623ddfb`.
- [ ] Production inventory re-recorded after **each** deploy (SHAs ≠ branch tips).

---

## 11. Reference documents

| Document | Location |
| --- | --- |
| Multi-agent coordination | `docs/MYSALOON_MULTI_AGENT_RELEASE_COORDINATION_REPORT.md` |
| Private media RC | `docs/MYSALOON_PRIVATE_MEDIA_SECURITY_RELEASE_REPORT.md` @ `0b533658` tree |
| HA unified | `docs/MYSALOON_HAIR_ADVISOR_UNIFIED_RELEASE_REPORT.md` (branch `fffb84f1`) |
| Morf unified lifecycle | `docs/MYSALOON_MORF_AI_UNIFIED_LIFECYCLE_REPORT.md` |
| Content Studio P0 | `docs/MYSALOON_CONTENT_STUDIO_RELEASE_READINESS_REPORT.md` @ `57d453ae` |
| Infrastructure + DR | `docs/MYSALOON_PRODUCTION_INFRASTRUCTURE_HARDENING_REPORT.md` §3 (backups, off-site gap) |
| HA unified (detail) | `My_barber_integration_hair_advisor_unified/docs/MYSALOON_HAIR_ADVISOR_UNIFIED_RELEASE_REPORT.md` |
| Morf lifecycle (detail) | `My_barber_integration_clean_morf_lifecycle/docs/MYSALOON_MORF_AI_UNIFIED_LIFECYCLE_REPORT.md` |
| Content Studio (detail) | `My_barber_feat_morf_ai_ecosystem_quality/docs/MYSALOON_CONTENT_STUDIO_RELEASE_READINESS_REPORT.md` |

## 12. Pass 2 audit log (2026-11-30)

| Action | Outcome |
| --- | --- |
| `git fetch origin` | All release/integration tips match remote (no stale coordinator SHAs) |
| VPS SSH (`mysaloon_vps` → `89.45.45.32`) | Confirmed production SHAs; backup inventory; **no** customer data or secrets read |
| Train A tests | **38/38** `media_store.tests` @ `0b533658` |
| Main CI | Still **failure** @ `9c241828` — jobs `backend`, `frontend-user` |
| Cross-train `media_store` | **No diff** `d8f5bca3` → `fffb84f1` or `7cb4bc21` |
| Agent worktrees | **Untouched** (no reset, no server kill) |

**Coordinator stop:** No production deploy or `main` merge performed. Awaiting owner release approval gate.