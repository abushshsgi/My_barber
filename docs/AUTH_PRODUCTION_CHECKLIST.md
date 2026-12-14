# MySaloon Auth 2.0 — production checklist

**Status:** post-`56faf55c` residual review. Do **not** restart production until credentials + flags are set and owner approves.

### Security gate notes
- Telegram: owner-token send lock (TTL 45s); resume pending `request_id` without second `checkSendAbility`; verify only when status=`sent`; one-time success claim.
- Redis fail-closed on resend reserve / send lock / email verify / Google presentation consume.
- Email: no HTML→text double-send; send-then-store; concurrent resend blocked.
- Google: iss/aud/exp/signature every request; JWT presentation one-time consume; nonce match+consume when claim present. Residual: stolen unused JWT once before exp.
- `/auth/methods/` never reports SMS when `AUTH_SMS_ENABLED=false`.
- **NO-GO** for production until real credential smoke tests pass (unit tests alone insufficient).

### VPS env (manual only — agents must not edit production `.env`)
Set on the VPS host yourself, then restart only after smoke approval:
`TELEGRAM_GATEWAY_TOKEN=<from gateway.telegram.org>` + `AUTH_TELEGRAM_ENABLED=true`.
If a token was pasted into chat, **rotate it** at gateway.telegram.org before production use.

## Architecture decision (Redis vs PostgreSQL)

| State | Store | Why |
|-------|--------|-----|
| OTP / Telegram challenge | Redis + TTL | Short-lived, high write rate, auto-expiry |
| Request-id → phone ownership | Redis | Replay / cross-phone rejection |
| Rate limits / resend | Redis | Atomic incr / add |
| User identity (phone, email, google_sub) | PostgreSQL `User` | Durable account identity |
| Access / refresh / sessions | PostgreSQL + JWT | Existing SimpleJWT + UserSession |

`UserIdentity` table: **deferred**. Current `phone` / `email` / `google_sub` + hardened Google linking is sufficient; additive identity table can land later without merging accounts.

## Feature flags (explicit enable required)

```
AUTH_TELEGRAM_ENABLED=true          # required + TELEGRAM_GATEWAY_TOKEN
AUTH_EMAIL_OTP_ENABLED=true         # required + working email backend
AUTH_GOOGLE_ENABLED=true            # required + GOOGLE_OAUTH_CLIENT_ID
AUTH_SMS_ENABLED=false              # keep false — no Eskiz / OTP.dev
OTP_PROVIDER=disabled
OTP_DEV_ENABLED=false
```

Credentials alone do **not** activate a provider.

## Telegram Gateway

1. Create token at https://gateway.telegram.org
2. Set `TELEGRAM_GATEWAY_TOKEN`, `AUTH_TELEGRAM_ENABLED=true`, `SMS_PROVIDER=telegram`
3. Optional: `TELEGRAM_GATEWAY_CODE_LENGTH=6`, `TELEGRAM_GATEWAY_TTL=300`, `TELEGRAM_GATEWAY_TIMEOUT=15`
4. Flow: `checkSendAbility` → `sendVerificationMessage(request_id)` → `checkVerificationStatus`

## Email OTP

1. Configure `RESEND_API_KEY` or SMTP (`EMAIL_*`, `DEFAULT_FROM_EMAIL`)
2. `AUTH_EMAIL_OTP_ENABLED=true`
3. Hash-only storage; send-then-store (no false delivery)

## Google

1. OAuth clients (Web + Android + iOS) in Google Cloud Console
2. `AUTH_GOOGLE_ENABLED=true`
3. `GOOGLE_OAUTH_CLIENT_ID=web,android,ios` (comma-separated)
4. Optional `GOOGLE_OAUTH_WEB_CLIENT_ID` for mobile idToken

## Deploy order (approval required)

1. Backup DB + Redis snapshot guidance
2. Deploy backend code (no destructive migrations in Auth 2.0 harden)
3. Set env flags + credentials on VPS (`backend/.env`) — **manual**
4. Restart **only** `mysaloon.service` (not Hair Advisor / aggregation workers)
5. `GET /api/v1/auth/methods/` health
6. Smoke: Telegram / Email / Google with real credentials (owner-run)
7. Deploy mobile build that reads `/auth/methods/`

## Rollback

1. Set `AUTH_TELEGRAM_ENABLED=false`, `AUTH_EMAIL_OTP_ENABLED=false` (keep Google if needed)
2. Redeploy previous backend tag / commit if required
3. Do **not** delete users, sessions, or `google_sub` / phone / email
4. SMS stays off unless deliberately enabling `AUTH_SMS_ENABLED`

## Smoke tests (manual, after approval)

- Telegram send + verify on a real number with Gateway balance
- Email OTP send + verify
- Google Sign-In new + existing verified email
- Confirm SMS never sent (Eskiz/OTP.dev logs empty)
