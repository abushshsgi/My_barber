# v3.5.0 final acceptance

**Release ref:** `d2b1f76b` (stack) + `e00bd8e9` (CI lint gate) on `main`  
**Production (verified):** backend/user/admin `d2b1f76b` on VPS  
**Owner authorization:** 2026-12-04 — finalize v3.5.0 (physical QA waived; GSC/GA4 disconnected accepted)

| Gate | Status |
|------|--------|
| GitHub Actions **CI** (`backend` + `frontend-user` + `build`) | **PENDING** on `e00bd8e9` (was **FAIL** on `d2b1f76b`: Prettier on 3 user-web files — fixed in `e00bd8e9`) |
| Critical automated tests (v3.5 scope) | **PASS** (reuse: 284 backend + 108 user unit; VPS Playwright 9/9; `prod-auth-smoke`) |
| Production deploy | **PASS** (`d2b1f76b`; no redeploy for lint-only `e00bd8e9`) |
| Ops monitoring schedule | **PASS** — `/etc/cron.d/mysaloon-monitoring` (5 min `collect_monitoring_snapshot`) |
| GSC/GA4 live sync | **WAIVED** — disconnected (credentials not in repo) |
| Physical device QA | **WAIVED** — owner |
| v3.5.0 tag / GitHub Release | **BLOCKED** until **CI** green on `e00bd8e9` |

## Rollback

Revert prod to v3.4.0 SHAs (`2f4391e4` / `cacb76f0`); backup `release-20261204-131402`. Reverse `ops_monitoring` migration only if rolling back DB.

## Sign-off

Owner: authorized (2026-12-04) · Release tag: pending CI