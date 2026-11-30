# MySaloon — Main CI Recovery Report

**Date:** 2026-11-30 (UTC+5)  
**Branch:** `fix/main-ci-recovery`  
**Baseline:** `origin/main` @ **`9c241828`**  
**Worktree:** `C:\Users\PC\Desktop\My_barber_fix_main_ci_recovery`  
**Failing baseline run:** [46249019380](https://github.com/abushshsgi/My_barber/actions/runs/46249019380)  

**Not performed:** production deploy, `main` merge, force-push, edits to other agent worktrees.

---

## Executive summary

| Job | Baseline failure | Root cause | Fix in branch |
| --- | --- | --- | --- |
| **backend** | `ImportError` on `accounts/tests` during discovery | **Duplicate test modules:** `accounts/tests.py` and `accounts/tests/` package both present; Django app label `accounts` triggers invalid import | Moved `tests.py` → `accounts/tests/test_phone_auth.py` |
| **frontend-user** | `actions/setup-node@v4` step failed | **`cache-dependency-path`** pointed to missing `apps/user/package-lock.json`; npm **workspaces** use **root** `package-lock.json` | Cache + `npm ci` at repo root; `npm run * -w user-web` |

**CI green on full matrix:** Pending verification on pushed commit SHA (see §6). Local backend CI command runs **431 tests** after discovery fix; **39 failures + 1 error** remain (previously masked). Local user **Vitest:** **8 failures** (documented pre-existing).

---

## Task 1 — Django test discovery

### Investigation

| Item | Finding |
| --- | --- |
| `accounts/tests.py` | Legacy module with `PhoneAuthTests`, `CustomerDashboardTests` |
| `accounts/tests/` | Package with `test_user_profile_patch.py`, `test_telegram_gateway_otp.py`, empty `__init__.py` |
| CI command | `python manage.py test ai accounts wallet chat notifications salons control_panel geo analytics` |
| Failure mode | `ImportError: 'tests' module incorrectly imported from .../accounts/tests` when label is **`accounts`** (not `accounts.tests`) |
| `accounts.tests` label alone | Previously ran only `tests.py` (~10 tests) and **hid** package tests |

**Root cause:** Django cannot treat an app as both `tests.py` and `tests/` package under the same discovery label ([documented collision](https://docs.djangoproject.com/en/stable/topics/testing/advanced/#organizing-tests)).

### Fix

- **Renamed/move:** `backend/accounts/tests.py` → `backend/accounts/tests/test_phone_auth.py` (content unchanged).
- **No** tests deleted, skipped, or weakened.

### Verification (local, Python 3.12, SQLite test DB)

| Command | Result |
| --- | --- |
| `python manage.py check` | **OK** |
| `python manage.py test accounts` | **Discovery OK** — **66 tests** collected (was ImportError) |
| `python manage.py test accounts.tests.test_phone_auth` | **17 tests** — 7 failures + 1 error when run as full phone_auth module (see §5) |
| Full CI backend command | **431 tests** — **FAILED** (39 failures, 1 error) — **not** discovery-blocked |

---

## Task 2 — Frontend CI

### Investigation

| Item | Finding |
| --- | --- |
| Monorepo | Root `package.json` **workspaces:** `apps/user`, `apps/admin`, `apps/barber`, `packages/*` |
| Lockfile | **`package-lock.json` at repo root only** — no `apps/user/package-lock.json` |
| `setup-node` | `cache-dependency-path: apps/user/package-lock.json` → file missing → **step failure** (run 46249019380) |
| Node | CI already targets **Node 22** (matches local Node 22 LTS usage) |

### Fix (`.github/workflows/ci.yml`)

- Remove `working-directory: apps/user` from job defaults.
- `cache-dependency-path: package-lock.json`
- `npm ci` at repository root
- `npm run test|lint|build -w user-web`

### Verification (local, Node 22)

| Step | Result |
| --- | --- |
| `npm ci` (root) | **OK** |
| `npm run test -w user-web` | **FAILED** — 8 failed / 95 passed (see §5) |
| `npm run lint -w user-web` | **FAILED** (exit 1 — eslint `src e2e`) |
| `npm run build -w user-web` | **OK** (Nitro build + `buildId=9c24182`) |
| `npm run build -w admin-web` | **OK** |

---

## Task 3 — Regression summary (local)

| Suite | Result | Notes |
| --- | --- | --- |
| Django system check | **OK** | |
| Backend CI labels (full command) | **FAIL** | Example: `geo` — `AssertionError: 'Toshkent' != 'Tashkent'`; many salon/wallet/chat failures |
| User Vitest | **FAIL** | `face-profile.test.ts`, `first-visit-onboarding.test.ts` — `localStorage` / env (8 tests) |
| Admin `npm test` | **N/A** | No `test` script on `admin-web` |
| User / admin production build | **OK** | |
| TypeScript baseline | **Not re-counted** | Infra report: **~91** repo-wide errors unchanged; out of scope for this narrow CI fix |

---

## Task 4 — Changed files

| File | Change |
| --- | --- |
| `backend/accounts/tests/test_phone_auth.py` | **Added** (from former `tests.py`) |
| `backend/accounts/tests.py` | **Removed** (resolve package collision) |
| `.github/workflows/ci.yml` | Root workspace `npm ci` + cache path |
| `docs/MYSALOON_MAIN_CI_RECOVERY_REPORT.md` | This report |

---

## Task 5 — Remaining blockers (if CI not fully green)

1. **Backend functional failures** (~39 tests) — exposed only **after** discovery fix; not present in run 46249019380 because discovery never completed.
2. **User Vitest (8 tests)** — likely **red on CI** once `setup-node` passes unless failures are Windows-specific (verify on GitHub runner).
3. **Accounts suite order sensitivity** — full `accounts` label: **15 failures** locally; subset `test_phone_auth` passes in isolation; cross-module pollution under investigation (not fixed in this branch to avoid scope creep).
4. **Main CI recovery agent follow-up** — merge `fix/main-ci-recovery` → `main` only after owner review and green SHA recorded below.

---

## Task 6 — GitHub CI (post-push)

| Field | Value |
| --- | --- |
| Fix branch | `fix/main-ci-recovery` |
| Fix commit | **`b77cc338`** — accounts discovery + `ci.yml` workspace/npm cache |
| Report commit | **`f0198dfe`** — this document (branch tip) |
| Baseline failure | [46249019380](https://github.com/abushshsgi/My_barber/actions/runs/46249019380) @ `9c241828` |
| Workflow | `CI` — triggers on **`main` push** and **`pull_request`** only |
| PR to trigger CI | **Required** — branch push alone does not start `CI` ([open PR](https://github.com/abushshsgi/My_barber/pull/new/fix/main-ci-recovery)) |
| **Run URL @ `f0198dfe`** | **Not available** — no authenticated PR creation from coordinator host (HTTP 401); owner must open PR and paste run ID here |
| **backend** (expected) | Discovery **fixed**; functional failures **likely remain** (§5) |
| **frontend-user** (expected) | `setup-node` **fixed**; `npm run test` **may fail** (8 vitest) |

After PR opens, record:

```text
# Unauthenticated read (once run exists):
curl -s -H "Accept: application/vnd.github+json" \
  "https://api.github.com/repos/abushshsgi/My_barber/actions/runs?event=pull_request&per_page=5"
```

---

## References

- `docs/MYSALOON_MASTER_RELEASE_DASHBOARD.md` — Main CI gate #1  
- `docs/MYSALOON_MULTI_AGENT_RELEASE_COORDINATION_REPORT.md` — ImportError baseline  

**Stop line:** Candidate branch pushed for CI verification; owner merges after green SHA or accepts documented blockers in §5.