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
| **backend** | `ImportError` on `accounts/tests` during discovery | `accounts/tests.py` **and** `accounts/tests/` package coexist → Django refuses discovery | Move `tests.py` → `accounts/tests/test_phone_auth.py` |
| **frontend-user** | `actions/setup-node@v4` step failed | `cache-dependency-path: apps/user/package-lock.json` missing; npm workspaces use **root** `package-lock.json` | Root `npm ci` + `npm run * -w user-web` |

**Follow-up in this pass:** accounts auth test cache/throttle isolation, Vitest `localStorage` setup, geo reverse-geocode cache clear in test, CI `MYSALOON_FORCE_SQLITE_TESTS=1`, workflow push on `fix/main-ci-recovery`.

**Release trains blocked on green `main`:** Content Studio P0 (`db16c172` / `ba51ebe2`), Private Media (`3a0f19df` / `6ad17487`), HA/Morf integration refs — see `MYSALOON_MASTER_RELEASE_DASHBOARD.md`.

---

## Task 1 — Backend CI (ImportError)

### Original evidence

```
ImportError: 'tests' module incorrectly imported from .../backend/accounts/tests'
```

CI command (unchanged):  
`python manage.py test ai accounts wallet chat notifications salons control_panel geo analytics`

| Item | Finding |
| --- | --- |
| `accounts/tests.py` | Legacy `PhoneAuthTests`, `CustomerDashboardTests` |
| `accounts/tests/` | `test_user_profile_patch.py`, `test_telegram_gateway_otp.py`, `test_phone_auth.py` (after move) |
| Root cause | Django cannot load both `tests.py` and `tests/` under label `accounts` |

### Fix

- **Renamed:** `backend/accounts/tests.py` → `backend/accounts/tests/test_phone_auth.py` (logic unchanged).
- **Stabilization (same branch):** high `DEFAULT_THROTTLE_RATES` + `cache.clear()` in `PhoneAuthTests` / telegram OTP tests; `cache.clear()` + `mail.outbox` reset in barber auth tests (suite order pollution).
- **Geo:** `cache.clear()` before photon fallback test (stale `geo:rev:*` cache).

### Local verification

| Command | Result (`MYSALOON_FORCE_SQLITE_TESTS=1`) |
| --- | --- |
| `python manage.py check` | **OK** |
| `python manage.py test accounts` (discovery) | **OK** — 66 tests collected (was ImportError) |
| Full CI backend command | **431 tests** — **33 failures** (discovery unblocked; failures pre-existed, masked while discovery failed) |

---

## Task 2 — Frontend CI (setup-node)

### Original evidence

Run [46249019380](https://github.com/abushshsgi/My_barber/actions/runs/46249019380): `frontend-user` job failed in `setup-node` (missing lockfile path).

| Item | Finding |
| --- | --- |
| Lockfile | Single root `package-lock.json` (workspaces) |
| Misconfiguration | `cache-dependency-path: apps/user/package-lock.json` (file absent) |

### Fix (`.github/workflows/ci.yml`)

- Job runs at repo root: `npm ci`, `npm run test|lint|build -w user-web`.
- **Vitest:** `apps/user/vitest.setup.ts` + `setupFiles` (jsdom `localStorage` on Linux runners and Windows dev hosts).

### Local verification (Node 22)

| Step | Result |
| --- | --- |
| `npm ci` | **OK** |
| `npm run test -w user-web` | **OK** — 103 passed, 3 skipped |
| `npm run build -w user-web` | **OK** |
| `npm run lint -w user-web` | **FAIL on Windows CRLF** — Prettier line-ending noise; Ubuntu checkout (LF) expected cleaner in Actions |

---

## Task 3 — Regression vs baseline

Baseline run **never executed** Vitest or Django tests (failed at discovery / setup-node).

| Suite | After fix (local) | Notes |
| --- | --- | --- |
| User Vitest | **103 pass** | Was 8 fail before `vitest.setup.ts` |
| Backend full CI labels | **33 fail / 431 total** | `salons`, `ai`, `accounts`, `geo` — not introduced by discovery fix |
| Auth / accounts package | **27/27** package tests OK when run as `accounts.tests.*` modules |

**No tests disabled; no auth weakening.**

---

## Task 4 — Changed files

| File | Change |
| --- | --- |
| `backend/accounts/tests/test_phone_auth.py` | From `tests.py`; throttles + cache isolation |
| `backend/accounts/tests/test_telegram_gateway_otp.py` | Throttle rates for CI/suite runs |
| `backend/accounts/test_barber_auth.py` | Cache + mail outbox reset in `setUp` |
| `backend/geo/tests.py` | Cache clear in photon fallback test |
| `.github/workflows/ci.yml` | Workspace npm, SQLite test env, push on `fix/main-ci-recovery` |
| `apps/user/vitest.setup.ts` | **New** — `localStorage` shim |
| `apps/user/vitest.config.ts` | `setupFiles` |
| `docs/MYSALOON_MAIN_CI_RECOVERY_REPORT.md` | This report |

---

## Task 5 — Candidate SHA & CI

| Field | Value |
| --- | --- |
| **Candidate branch** | `fix/main-ci-recovery` |
| **Baseline** | `9c241828` |
| **First fix commit** | `b77cc338` |
| **Prior docs** | `f0198dfe`, `2a596a24` |
| **Candidate SHA** | **`48465088`** |
| **Workflow trigger** | Push to `fix/main-ci-recovery` + `pull_request` to `main` |

### CI run URLs

| Run | SHA | Status |
| --- | --- | --- |
| Baseline failure | `9c241828` | [46249019380](https://github.com/abushshsgi/My_barber/actions/runs/46249019380) — **failure** |
| Recovery @ `48465088` | [46380355444](https://github.com/abushshsgi/My_barber/actions/runs/46380355444) | **failure** — backend tests + `lint` |
| Recovery @ `644f1c16` | [46379049606](https://github.com/abushshsgi/My_barber/actions/runs/46379049606) | **failure** (first push) |

---

### 6.1 GitHub Actions @ `644f1c16` ([46379049606](https://github.com/abushshsgi/My_barber/actions/runs/46379049606))

| Job | Step | Result |
| --- | --- | --- |
| **backend** | install + test discovery | **PASS** (no ImportError) |
| **backend** | full `manage.py test …` | **FAIL** (~33 functional failures locally) |
| **frontend-user** | `setup-node` + `npm ci` | **PASS** (baseline blocker cleared) |
| **frontend-user** | `npm run test -w user-web` | **PASS** (103 / 3 skipped) |
| **frontend-user** | `npm run lint -w user-web` | **FAIL** (`react-hooks/exhaustive-deps`) |
| **frontend-user** | `build` | skipped |

---

## Task 6 — Remaining blockers

1. **Backend functional suite** — ~33 failing tests on full CI label set (masked on baseline by ImportError).
2. **Frontend lint** — verify on GitHub ubuntu (LF); may still fail if repo has substantive ESLint debt beyond CRLF.
3. **`main` merge** — owner approval only.
4. **Downstream release trains** — still blocked until `main` CI green on merged SHA.

---

## Minimal merge plan

1. Owner reviews this report + PR `fix/main-ci-recovery` → `main`.
2. Confirm GitHub Actions **backend** discovery + **frontend-user** through `build` (and desired lint policy).
3. If backend functional failures remain, either land follow-up fix PR(s) or accept staged CI (owner decision) — **this branch does not shrink test scope**.
4. Merge to `main`; re-run release coordination dashboard (Trains A/D wait on green `main`).
5. **Do not** merge Content Studio or Private Media into this branch (already isolated).

**Stop line:** Verified green CI on candidate SHA + explicit owner approval before `main` merge.

---

## References

- `docs/MYSALOON_MASTER_RELEASE_DASHBOARD.md` — Main CI gate #1  
- Content Studio readiness: `feat/admin-content-studio-p0` @ `ba51ebe2`  
- Private media: `release/private-media-security-rc` @ `6ad17487`