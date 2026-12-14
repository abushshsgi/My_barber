# Auth providers — production checklist (no auto-deploy)

## Required env (do not commit secrets)

```
AUTH_TELEGRAM_ENABLED=true
SMS_PROVIDER=telegram
TELEGRAM_GATEWAY_TOKEN=<from gateway.telegram.org>
TELEGRAM_GATEWAY_TIMEOUT=15
TELEGRAM_GATEWAY_CODE_LENGTH=6

AUTH_EMAIL_OTP_ENABLED=true
# existing EMAIL_* / RESEND_API_KEY / DEFAULT_FROM_EMAIL

AUTH_GOOGLE_ENABLED=true
GOOGLE_OAUTH_CLIENT_ID=<web,android,ios comma-separated>
GOOGLE_OAUTH_WEB_CLIENT_ID=<web client>

AUTH_SMS_ENABLED=false
OTP_PROVIDER=disabled
OTP_DEV_ENABLED=false
```

## Safety

1. Keep `AUTH_SMS_ENABLED=false` — Eskiz/OTP.dev must not send.
2. No Telegram → SMS fallback.
3. Apply migrations only if added (this change: no new DB models).
4. Restart `mysaloon.service` only after owner approval.
5. Smoke-test: Telegram send/verify, email OTP, Google ID token — with real credentials.

## Rollback

Set `AUTH_TELEGRAM_ENABLED=false` / `AUTH_EMAIL_OTP_ENABLED=false` and keep Google as before.
SMS stays off unless `AUTH_SMS_ENABLED=true` is set deliberately.
