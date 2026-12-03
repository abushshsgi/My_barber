#!/usr/bin/env bash
# Idempotent: ensure deploy smoke creds exist in backend .env (never prints secrets).
set -euo pipefail
ENV_FILE="${MYSALOON_ENV_FILE:-/var/www/mysaloon/source/backend/.env}"
EMAIL_KEY=MYSALOON_DEPLOY_ADMIN_EMAIL
PASS_KEY=MYSALOON_DEPLOY_ADMIN_PASSWORD
FLAG_KEY=MYSALOON_ALLOW_DEPLOY_SMOKE_ADMIN
DEFAULT_EMAIL="${MYSALOON_DEPLOY_ADMIN_EMAIL_DEFAULT:-deploy-smoke@mysaloon.uz}"
touch "$ENV_FILE"
chmod 600 "$ENV_FILE"
if ! grep -q "^${EMAIL_KEY}=" "$ENV_FILE"; then
  echo "${EMAIL_KEY}=${DEFAULT_EMAIL}" >>"$ENV_FILE"
fi
if ! grep -q "^${PASS_KEY}=" "$ENV_FILE"; then
  echo "${PASS_KEY}=$(openssl rand -base64 24)" >>"$ENV_FILE"
fi
if ! grep -q "^${FLAG_KEY}=" "$ENV_FILE"; then
  echo "${FLAG_KEY}=1" >>"$ENV_FILE"
fi
echo "DEPLOY_SMOKE_ENV_READY"

# shellcheck source=deploy/vps/_read_deploy_env.sh
# Optional follow-up (run separately): ensure_deploy_smoke_admin with keys from mysaloon_read_env.