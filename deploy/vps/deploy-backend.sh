#!/usr/bin/env bash
# VPS da Django API ni yangilaydi (mysaloon.service).
# Ishlatish (serverda root): bash deploy/vps/deploy-backend.sh
set -euo pipefail

ROOT="${MYSALOON_ROOT:-/var/www/mysaloon/source}"
VENV="${MYSALOON_VENV:-/var/www/mysaloon/venv}"
SVC="${MYSALOON_API_SERVICE:-mysaloon.service}"

cd "$ROOT"
git fetch origin
DEPLOY_SHA="${MYSALOON_DEPLOY_SHA:-}"
if [ -n "$DEPLOY_SHA" ]; then
  git checkout --detach "$DEPLOY_SHA"
  ACTUAL="$(git rev-parse HEAD)"
  WANTED="$(git rev-parse "${DEPLOY_SHA}^{commit}")"
  if [ "$ACTUAL" != "$WANTED" ]; then
    echo "FATAL: MYSALOON_DEPLOY_SHA=$DEPLOY_SHA resolved to $ACTUAL (wanted $WANTED)" >&2
    exit 1
  fi
  echo "Pinned backend checkout: $ACTUAL"
else
  git pull --ff-only origin main
  echo "WARNING: no MYSALOON_DEPLOY_SHA — deployed $(git rev-parse --short HEAD) from origin/main" >&2
fi
chown -R mysaloon:mysaloon "$ROOT"
sudo -u mysaloon bash -lc "cd ${ROOT}/backend && ${VENV}/bin/python manage.py migrate --noinput"
sudo -u mysaloon bash -lc "cd ${ROOT}/backend && ${VENV}/bin/python manage.py seed_product_guides" || true
sudo -u mysaloon bash -lc "cd ${ROOT}/backend && ${VENV}/bin/python manage.py seed_route_guides" || true

echo "=== Try-on systemd units (VPS paths) ==="
install -m 644 "${ROOT}/backend/deploy/mysaloon-tryon-worker.service" /etc/systemd/system/mysaloon-tryon-worker.service
install -m 644 "${ROOT}/backend/deploy/mysaloon-tryon-worker@.service" /etc/systemd/system/mysaloon-tryon-worker@.service
systemctl daemon-reload
# Default: try-on workers run inside mysaloon.service (backend/bin/start.sh). Standalone unit stays disabled.
_ensure_env_key() {
  local key="$1" val="$2"
  local env_file="${ROOT}/backend/.env"
  if grep -q "^${key}=" "$env_file"; then
    sed -i "s|^${key}=.*|${key}=${val}|" "$env_file"
  else
    echo "${key}=${val}" >>"$env_file"
  fi
}

if [ "${MYSALOON_STANDALONE_TRYON_WORKER:-0}" = "1" ]; then
  _ensure_env_key "TRYON_WORKER_COUNT" "0"
  echo "TRYON_WORKER_COUNT=0 (embedded off; standalone systemd worker on)"
  systemctl enable mysaloon-tryon-worker.service
  systemctl restart mysaloon-tryon-worker.service
  systemctl is-active mysaloon-tryon-worker.service
else
  _ensure_env_key "TRYON_WORKER_COUNT" "2"
  echo "TRYON_WORKER_COUNT=2 (embedded workers via ${SVC})"
  systemctl disable --now mysaloon-tryon-worker.service 2>/dev/null || true
  systemctl stop 'mysaloon-tryon-worker@*' 2>/dev/null || true
  systemctl disable 'mysaloon-tryon-worker@*' 2>/dev/null || true
  echo "Standalone try-on worker disabled (embedded workers in ${SVC})."
fi

systemctl restart "$SVC"
sleep 3
systemctl is-active "$SVC"
curl -sS -o /dev/null -w 'health=%{http_code}\n' https://api.mysaloon.uz/health/
git -C "$ROOT" log -1 --oneline
