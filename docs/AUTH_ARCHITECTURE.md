# Authentication architecture (Auth 2.0)

## Providers

1. **Telegram Gateway** — phone OTP; Telegram generates code; server verifies via `checkVerificationStatus`.
2. **Email OTP** — 6-digit hashed code; send-then-store.
3. **Google** — ID token verified every request (iss / aud / exp / signature). Exact JWT presentation is consumed once (TTL ≤ exp). When the token includes `nonce`, client nonce must match (raw or SHA-256) and is consumed once. `sub` alone does not prevent replay.

**Residual Google replay risk:** a stolen unused JWT can still authenticate **once** before natural expiry if Redis is up and (when present) nonce matches. Not a permanent blacklist — keys expire with the token.

SMS (Eskiz / OTP.dev) is disabled unless `AUTH_SMS_ENABLED=true`. No Telegram→SMS fallback.

## Identity

Durable fields on `accounts.User`:

- `phone` (E.164 / UZ normalized)
- `email` (+ `email_verified_at`)
- `google_sub` (unique)

Google auto-link by email only if MySaloon email is already verified (or synthetic phone email). Unverified email match → `GOOGLE_LINK_REQUIRES_VERIFIED_EMAIL`.

## Challenges (Redis)

Telegram challenge JSON + reverse `request_id → phone` binding.
Statuses: created / pending / sent / verified / expired / failed / cancelled.

Send lock: owner token + TTL (45s). Release only by owner; TTL recovers abandoned locks. Pending `request_id` is resumed after send timeout — no second `checkSendAbility`.

Send / resend / verify / Google replay consume are **fail-closed** when Redis errors.

### Redis recovery

When Redis returns: expired TTLs self-heal; abandoned Telegram send locks expire ≤45s; pending Gateway `request_id` may still be resumed once; Google presentation keys vanish after token exp (re-login required). Do not flush Redis during an active OTP window unless accepting forced re-sends.

## API

| Method | Path |
|--------|------|
| GET | `/api/v1/auth/methods/` |
| POST | `/api/v1/auth/phone/send-code/` (alias `/auth/telegram/send/`) |
| POST | `/api/v1/auth/phone/verify/` (alias `/auth/telegram/verify/`) |
| POST | `/api/v1/auth/email/otp/send/` |
| POST | `/api/v1/auth/email/otp/verify/` |
| POST | `/api/v1/auth/google/` |
| POST | `/api/v1/auth/token/refresh/` |
| POST | `/api/v1/auth/logout/` |

## Mobile

Landing loads `/auth/methods/` and hides disabled providers. Tokens remain in SecureStore (existing).
