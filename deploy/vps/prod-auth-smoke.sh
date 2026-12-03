#!/usr/bin/env bash
# Runs on VPS; uses deploy admin env vars if set. Does not print secrets.
set -euo pipefail
set -a
# shellcheck disable=SC1091
source /var/www/mysaloon/source/backend/.env 2>/dev/null || true
set +a
EMAIL="${MYSALOON_DEPLOY_ADMIN_EMAIL:-${DEPLOY_ADMIN_EMAIL:-}}"
PASS="${MYSALOON_DEPLOY_ADMIN_PASSWORD:-${DEPLOY_ADMIN_PASSWORD:-}}"
if [ -z "$EMAIL" ] || [ -z "$PASS" ]; then
  echo "NO_DEPLOY_ADMIN_CREDS"
  exit 2
fi
CODE=$(curl -sS -o /tmp/ms_token.json -w "%{http_code}" -X POST https://api.mysaloon.uz/api/v1/admin/auth/token/ \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"${EMAIL}\",\"password\":\"${PASS}\"}")
echo "token_http=${CODE}"
if [ "$CODE" != "200" ]; then
  exit 3
fi
TOKEN=$(python3 -c "import json; print(json.load(open('/tmp/ms_token.json'))['access'])")
for path in \
  /api/v1/admin/barbers/?page=1 \
  /api/v1/admin/bookings/?page=1 \
  /api/v1/admin/morph-ai/queue/ \
  /api/v1/admin/content/articles/?page=1; do
  HC=$(curl -sS -o /dev/null -w "%{http_code}" -H "Authorization: Bearer ${TOKEN}" "https://api.mysaloon.uz${path}")
  echo "${path} http=${HC}"
done
rm -f /tmp/ms_token.json