#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=deploy/vps/_read_deploy_env.sh
source "${SCRIPT_DIR}/_read_deploy_env.sh"
export MYSALOON_ALLOW_DEPLOY_SMOKE_ADMIN="$(mysaloon_read_env MYSALOON_ALLOW_DEPLOY_SMOKE_ADMIN)"
export MYSALOON_DEPLOY_ADMIN_EMAIL="$(mysaloon_read_env MYSALOON_DEPLOY_ADMIN_EMAIL)"
export MYSALOON_DEPLOY_ADMIN_PASSWORD="$(mysaloon_read_env MYSALOON_DEPLOY_ADMIN_PASSWORD)"
if [ -z "$MYSALOON_ALLOW_DEPLOY_SMOKE_ADMIN" ] || [ -z "$MYSALOON_DEPLOY_ADMIN_PASSWORD" ]; then
  echo "MISSING_DEPLOY_SMOKE_ENV"
  exit 2
fi
sudo -u mysaloon bash -lc "cd /var/www/mysaloon/source/backend && /var/www/mysaloon/venv/bin/python manage.py ensure_deploy_smoke_admin"