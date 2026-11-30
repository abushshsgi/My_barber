# MySaloon — Master Release Dashboard

**Coordinator:** Principal release engineering pass  
**Date:** 2026-11-30 (UTC+5)  
**Coordination branch:** `integration/multi-agent-release-dashboard`  
**Base coordination commit:** `567d79fe` (prior pass 2) → **this commit** (pass 3)  
**Mode:** Read-only production + repo audit. **No** deploy, merge, force-push, or prod DB writes.

### Dashboard authority (anti-drift)

| Rule | Detail |
| --- | --- |
| **Authoritative master dashboard** | **Only** `integration/multi-agent-release-dashboard` — this file |
| **Subsystem reports** | Feature agents own train reports on their branches; coordinator **links** them here — does not fork copies |
| **Known drift** | `release/private-media-security-rc` @ `42ffc25a` contains a **stale duplicate** of this dashboard + CS readiness report — **ignore** for owner decisions |
| **Feature freeze** | Train D P0 code frozen @ **`db16c172`** — verification/docs only (`ba51ebe2`) until owner approval |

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
| **Private media RC** | **Not deployed** | `9355fe18` / deploy pin `3a0f19df` | Security delta not live · prod Redis **7.0.15** confirmed |

### 1.1 Service & platform health

| Check | Result |
| --- | --- |
| `mysaloon.service` | **active** |
| `mysaloon-user.service` | **active** |
| `GET https://api.mysaloon.uz/health/` | **200** — Redis ping, channel layer, cache **ready** |
| `GET https://mysaloon.uz/version.json` | **200** |
| Redis `PONG` | **OK** |
| Redis server version (`6379`, read-only) | **`7.0.15`** (2026-11-30 private-media gate) |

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
| **A** | Private media security | `release/private-media-security-rc` | tip **`42ffc25a`** · code **`6ad17487`** · deploy **`3a0f19df`** · verify docs **`9355fe18`** | Redis **13/13** isolated; prod **7.0.15** accept **PENDING** |
| **B₀** | HA recovered user | `integration/recovered-clean-ha-user-rc` | **`62e71519`** | unchanged |
| **B₁** | HA extended fullstack | `integration/clean-hair-advisor-user-rc` | tip **`c7722bf7`** · gate **`7ec51f4b`** | Was `fffb84f1` — B1 acceptance report |
| **C₀** | Morf recovered | `integration/recovered-clean-morf-lifecycle-rc` | **`bc0e9b1d`** | unchanged |
| **C₁** | Morf extended UX | `integration/clean-morf-lifecycle-rc` | tip **`b7622c8b`** · gate **`358a8043`** | Was `7cb4bc21` |
| **D** | Content Studio P0 | `feat/admin-content-studio-p0` | docs **`ba51ebe2`** · code RC **`db16c172`** | **P0 PASS** — feature **frozen** |
| **E** | Infrastructure | `feat/production-infrastructure-hardening` | **`370df00f`** | Was `67798b8d` — isolated PG restore drill |
| — | Coordination docs | `integration/multi-agent-release-dashboard` | **`567d79fe`** + this commit | authoritative registry |
| ⚠ | Poisoned ref | `fix/private-media-authorization` (local) | `c623ddfb` | **Never push** |
| ✓ | Remote security fix | `origin/fix/private-media-authorization` | `d7aa3c27` | |

---

## 3. Release acceptance status (allowed values only)

| Train | Candidate SHA | Status | Tests passed | Tests failed / skipped | CI (exact SHA) | Blocker summary |
| --- | --- | --- | --- | --- | --- | --- |
| **Main CI** | `9c241828` | **BLOCKED** | — | Backend discovery **ImportError** `accounts/tests`; frontend `setup-node` fail | [#1490](https://github.com/abushshsgi/My_barber/actions/runs/46249019380) @ `9c241828` | No green `main` — **release sequence gate #1** |
| **A Security** | `3a0f19df` (deploy) · `6ad17487` (code tip) · `9355fe18` (verify docs) | **BLOCKED** (owner gates) | Redis acceptance **13/13**; `media_store.tests` **38/38** @ Redis **3.0.504** (compat); prod Redis **7.0.15** confirmed; reconnect **PASS** | Redis **7.0.15** isolated accept **PENDING**; mobile device **PENDING**; VPS pre-release backup **script ready** — **day-of run PENDING** | No workflow on RC branch | Owner sign-off + Main CI green + backup run + device soak |
| **B₀ HA user** | `62e71519` | **QA IN PROGRESS** | Prior pass: media 25 + HA subset | Full unified gate not re-run @ coordinator | None on SHA | Superseded for review by **B₁** unless minimal merge wanted |
| **B₁ HA unified** | `7ec51f4b` (gate) @ branch `c7722bf7` | **QA IN PROGRESS** | Unified report: HA **73** Django OK, Playwright scanner **6/6**, resolver **6/6**; `media_store` **22/22** | PG16 CI **not run** @ tip; admin UI screenshots **gap**; mobile `tsc` fail; **no physical scanner** | Branch push only | Owner review `MYSALOON_HAIR_ADVISOR_UNIFIED_RELEASE_REPORT.md` @ `c7722bf7` |
| **C₀ Morf** | `bc0e9b1d` | **QA IN PROGRESS** | Prior: 23 lifecycle + media | Browser/mobile E2E incomplete | None | Baseline for security review |
| **C₁ Morf UX** | `358a8043` (gate) @ branch `b7622c8b` | **QA IN PROGRESS** | Lifecycle queue fix + C1 acceptance report; `media_store` diff vs RC **empty** | Browser/mobile E2E incomplete; charging not audited | None | Review `MYSALOON_MORF_AI_UNIFIED_LIFECYCLE_REPORT.md` + subscription root-cause pin @ `b7622c8b` |
| **D Content Studio** | `db16c172` (docs `ba51ebe2`) | **READY FOR OWNER APPROVAL** | E2E **13/13**; backend **32/32** local; **feature development frozen** | **Final-candidate** PG16 CI @ `db16c172` remains release gate (inherited success @ `c5a35241` until optional re-run) | E2E [#46367764038](https://github.com/abushshsgi/My_barber/actions/runs/46367764038); PG [#46276361426](https://github.com/abushshsgi/My_barber/actions/runs/46276361426) | Owner sign-off — **no P1/P2** until merged |
| **E Infra** | `370df00f` | **QA IN PROGRESS** | VPS audit + **2026-11-30** isolated PG restore drill documented | TS baseline 91 err; off-site backup gap; hair-aggregation worker **enabled on prod** | N/A | Ops approval before prod systemd/nginx changes |

---

## 4. CI status matrix (by exact SHA)

| SHA | Branch / context | Workflow | Run | Conclusion | Notes |
| --- | --- | --- | --- | --- | --- |
| `9c241828` | `main` | CI | [46249019380](https://github.com/abushshsgi/My_barber/actions/runs/46249019380) | **failure** | Backend: `accounts/tests` ImportError (reproduced locally); frontend: `setup-node` failed |
| `9c241828` | `main` | Deploy VPS | [46249019392](https://github.com/abushshsgi/My_barber/actions/runs/46249019392) | skipped | Docs push |
| `7c22e117` | (prod user) | CI | [46247714698](https://github.com/abushshsgi/My_barber/actions/runs/46247714698) | failure | Historical |
| `db16c172` | `feat/admin-content-studio-p0` | Content Studio E2E | [46367764038](https://github.com/abushshsgi/My_barber/actions/runs/46367764038) | **success** | Run **#29** — 13 lifecycle scenarios |
| `c5a35241` | `feat/admin-content-studio-p0` | Content Studio PostgreSQL QA | [46276361426](https://github.com/abushshsgi/My_barber/actions/runs/46276361426) | **success** | PG **#5** (inherited @ RC) |
| `57d453ae` | `feat/admin-content-studio-p0` | Content Studio E2E | [46280980362](https://github.com/abushshsgi/My_barber/actions/runs/46280980362) | **failure** | Superseded |
| `0b533658` | `release/private-media-security-rc` | CI | — | not triggered | `ci.yml` = `main` + PR only |
| `c7722bf7` / `b7622c8b` / `62e71519` / `bc0e9b1d` | integration | — | — | none | Owner: scoped workflows or PR to trigger |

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
| `62e71519`, `c7722bf7` | **No** | **No** |
| `bc0e9b1d`, `b7622c8b` | **No** | **No** |
| `db16c172` | N/A (Train D RC) | **No** on clean B/C baselines |
| `feat/hair-advisor-user-mobile-integration` | Shared history / CI commits | Risk |
| `feat/morf-ai-generation-backend` | CI stack ancestry | **Yes** (`58f87ab9`) |
| `fix/private-media-authorization` @ `c623ddfb` | — | **Yes** — poisoned |

---

## 7. Train-specific coordinator verdict

### Train A — deploy `3a0f19df` · code `6ad17487` · verify docs `9355fe18`

| SHA | Role |
| --- | --- |
| `3a0f19df` | **Security code RC** — deploy pin (`MYSALOON_DEPLOY_SHA`); Redis acceptance harness + RESP2 |
| `6ad17487` | **Code tip** — `pre-release-backup.sh` checksum / `pg_restore -l` verification (only non-doc delta after `3a0f19df`) |
| `9355fe18` | **Verification documentation** — §14 compatibility gate (not deploy SHA) |
| `4110cdc2` | Docs follow-up on `9355fe18` |
| `42ffc25a` | Branch tip — **docs-only** (+ erroneous CS dashboard copy; not authoritative) |

- **Preserve:** `private_auth.py`, `private_signing.py`, grant cache, Nitro private prefix deny.
- **Verified:** Redis isolated acceptance **13/13**; `media_store.tests` **38/38** @ Redis 3.0.504; production Redis version **7.0.15** (read-only).
- **Remaining gates:** Redis **7.0.15** isolated acceptance matrix; mobile device soak; owner sign-off; Main CI green; VPS **day-of** `pre-release-backup.sh` execution.
- **Rollback:** Revert to pre-RC SHAs; keep `2026-11-30` PG dump.

### Train B — `7ec51f4b` / `c7722bf7` vs `62e71519`

- **Gate commit:** `7ec51f4b` — B1 final acceptance evidence; branch tip `c7722bf7` pins gate vs tip.
- **`media_store`:** Empty diff vs RC (verified on integration line).
- **Explicit non-approval:** PG16 workflow **not** green @ tip; no physical scanner; admin Playwright staff session **gap**.
- **Recommendation:** Owner chooses **B₀** vs **B₁** using `MYSALOON_HAIR_ADVISOR_UNIFIED_RELEASE_REPORT.md` on `integration/clean-hair-advisor-user-rc`.

### Train C — `358a8043` / `b7622c8b` vs `bc0e9b1d`

- **Gate commit:** `358a8043` — C1 lifecycle acceptance + queue test fix; tip `b7622c8b` documents subscription failure root cause.
- **`media_store`:** Unchanged vs RC.
- **Requires:** `0038` migrate, lifecycle E2E, billing/charging review (not run in coordinator pass).

### Train D — `db16c172` / `ba51ebe2`

- **Independent** — P0 verification **PASS** (E2E #29 @ `db16c172`). **Feature development frozen.** Docs-only tip `ba51ebe2`. Do not merge CS ancestry into B/C.
- **PostgreSQL:** CI #5 @ `c5a35241` **inherited** (no `content_seo` commits after); optional owner `workflow_dispatch` @ `db16c172` for audit trail before merge.

### Train E — `370df00f`

- **Isolated** — `MYSALOON_PRODUCTION_INFRASTRUCTURE_HARDENING_REPORT.md` @ `370df00f`: VPS audit + **isolated PostgreSQL restore drill** (2026-11-30). Hair aggregation worker **enabled on prod** (flagged risk).

---

## 8. Agent ownership (do not duplicate work)

| Agent / worktree | Branch @ SHA | Ports | Current task | Latest result | Next action |
| --- | --- | --- | --- | --- | --- |
| **Release coordinator** | `integration/multi-agent-release-dashboard` | 3011 / 8011 | Dashboard + gates | This document | Commit; monitor CI fix |
| **Main CI recovery** | (unassigned branch) | — | Fix `accounts/tests` discovery + CI Node | **BLOCKED** on `main` | Land fix SHA; green CI |
| **Private media / Train A** | `release/private-media-security-rc` @ `6ad17487` (tip `42ffc25a`) | Primary 3010 / 8010 | Owner gates | Redis **13/13**; media **38/38** | Redis 7 accept + device + backup |
| **Hair Advisor unified** | `My_barber_integration_hair_advisor_unified` @ `c7722bf7` | 3012 / **8003** | B1 gates | Report @ `7ec51f4b` | Device + PG CI |
| **Morf lifecycle** | `My_barber_integration_clean_morf_lifecycle` @ `b7622c8b` | 3013 / 8013 | C1 UX | Gate `358a8043` | E2E + owner review |
| **Admin studio (source)** | `feat/hair-advisor-admin-studio` @ `8ae7aec2` | 3014 / 8014 | Admin features | Integrated into B₁ | Stay out of B₀ |
| **Content Studio** | `feat/admin-content-studio-p0` @ `ba51ebe2` (RC `db16c172`) | (agent) | **P0 frozen** — no feature commits | E2E **46367764038** pass | **Await owner approval** |
| **Infrastructure** | `feat/production-infrastructure-hardening` @ `370df00f` | — | Ops hardening | PG restore drill 2026-11-30 | Owner ops sign-off |

**Primary repo:** `My_barber` @ `release/private-media-security-rc` — Train A worktree; untracked QA sqlite only.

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

Content Studio P0 gates **green** — merge still **after** Main CI + owner sign-off (no P1/P2).

---

## 10. Owner approval checklist (stop line)

- [ ] **Main CI** green on recorded fix SHA (not `9c241828`).
- [ ] Fresh PG backup ≤ 24h (`mysaloon_2026-11-30_03-00-01.dump` or newer).
- [ ] **Train A:** Owner signs RC report; staging Redis grant smoke; deploy order FE→BE documented.
- [ ] **Train A:** Redis **7.0.15** isolated acceptance; mobile device soak; VPS day-of backup run.
- [ ] **Train B:** Choose `62e71519` vs `7ec51f4b` / `c7722bf7`; device scanner evidence; migrate `0005` plan.
- [ ] **Train C:** Choose `bc0e9b1d` vs `358a8043` / `b7622c8b`; migrate `0038`; Morf E2E + charging check.
- [x] **Train D:** P0 verification @ `db16c172` ([46367764038](https://github.com/abushshsgi/My_barber/actions/runs/46367764038) **success**).
- [ ] **Train D:** Owner approval + merge after Main CI green; **final-candidate** PG16 CI @ `db16c172` (optional re-run; inherited `c5a35241` until then).
- [ ] **Train E:** Explicit approval for any prod systemd/nginx change.
- [ ] **No** push from `fix/private-media-authorization` @ `c623ddfb`.
- [ ] Production inventory re-recorded after **each** deploy (SHAs ≠ branch tips).

---

## 11. Reference documents

| Document | Location |
| --- | --- |
| Multi-agent coordination | `docs/MYSALOON_MULTI_AGENT_RELEASE_COORDINATION_REPORT.md` |
| Private media RC | `docs/MYSALOON_PRIVATE_MEDIA_SECURITY_RELEASE_REPORT.md` on `release/private-media-security-rc` @ verify docs **`9355fe18`** |
| HA unified | `docs/MYSALOON_HAIR_ADVISOR_UNIFIED_RELEASE_REPORT.md` on `integration/clean-hair-advisor-user-rc` @ **`c7722bf7`** |
| Morf unified lifecycle | `docs/MYSALOON_MORF_AI_UNIFIED_LIFECYCLE_REPORT.md` on `integration/clean-morf-lifecycle-rc` @ **`b7622c8b`** |
| Content Studio P0 | `docs/MYSALOON_CONTENT_STUDIO_RELEASE_READINESS_REPORT.md` on `feat/admin-content-studio-p0` @ **`ba51ebe2`** (RC **`db16c172`**) |
| Infrastructure | `docs/MYSALOON_PRODUCTION_INFRASTRUCTURE_HARDENING_REPORT.md` on `feat/production-infrastructure-hardening` @ **`370df00f`** |

**Coordinator stop:** No production deploy or `main` merge performed. Awaiting owner release approval gate.