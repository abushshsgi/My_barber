# v3.5.0 final acceptance

**Tag:** `v3.5.0` @ `abff5dad` (mandatory **CI#1544** green) · **Prod** `d2b1f76b` (unchanged)  
**Owner authorization:** 2026-12-04 — finalize v3.5.0 (physical QA **waived**; GSC/GA4 **disconnected accepted**)

| Gate | Status |
|------|--------|
| GitHub Actions **CI** on release line | **PASS** — CI#1544 `abff5dad` (`d2b1f76b` was **FAIL** CI#1541 Prettier) |
| Critical automated tests | **PASS** (reuse: 284 backend + 108 user; VPS Playwright 9/9; `prod-auth-smoke`) |
| Production deploy | **PASS** `d2b1f76b` — no redeploy for CI-only `abff5dad` |
| Ops monitoring schedule | **PASS** — `/etc/cron.d/mysaloon-monitoring` (5 min) |
| GSC/GA4 live sync | **WAIVED** |
| Physical device QA | **WAIVED** |

## Sign-off

Owner: **authorized** 2026-12-04 · Release engineering: **CI gate satisfied** on `abff5dad`