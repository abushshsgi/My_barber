# Authentication architecture (Auth 2.0)

## Providers

1. **Telegram Gateway** — phone OTP; Telegram generates code; server verifies via `checkVerificationStatus`.
2. **Email OTP** — 6-digit hashed code; send-then-store.
3. **Google** — ID token verified server-side (`sub` is identity).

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
