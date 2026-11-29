#!/usr/bin/env bash
# Read-only production inventory. No restarts, no writes, no secret output.
set -euo pipefail

echo "=== TIMESTAMP ==="
date -u +%Y-%m-%dT%H:%M:%SZ

echo "=== DISK ==="
df -h / /var/lib/mysaloon 2>/dev/null || df -h /

echo "=== MEMORY ==="
free -h

echo "=== LOAD ==="
uptime

echo "=== SERVICES ==="
for u in nginx postgresql redis-server mysaloon mysaloon-user; do
  printf '%s: ' "$u"
  systemctl is-active "$u" 2>/dev/null || echo "unknown"
done

echo "=== GIT SHAs ==="
git -C /opt/mysaloon/Mybarber rev-parse HEAD 2>/dev/null || echo "NO_FE_GIT"
git -C /var/www/mysaloon/source rev-parse HEAD 2>/dev/null || echo "NO_BE_GIT"
if [ -f /var/lib/mysaloon/deployed-sha ]; then
  echo -n "deployed-sha: "
  cat /var/lib/mysaloon/deployed-sha
fi

echo "=== NGINX ==="
nginx -t 2>&1 || true

echo "=== CERTBOT (expiry) ==="
if command -v certbot >/dev/null 2>&1; then
  certbot certificates 2>/dev/null | sed -n '1,80p' || true
else
  echo "certbot not installed"
fi

echo "=== LISTEN (selected) ==="
ss -lntp 2>/dev/null | grep -E ':80|:443|:3000|:8000|:5432|:6379' || true

echo "=== POSTGRES ==="
sudo -u postgres psql -tAc "SELECT version();" | head -1

echo "=== REDIS ==="
redis-cli PING 2>/dev/null || echo "redis-cli failed"

echo "=== BACKUP ROOT ==="
ls -lt /var/lib/mysaloon/backups 2>/dev/null | head -12 || echo "no /var/lib/mysaloon/backups"

LATEST="$(ls -td /var/lib/mysaloon/backups/release-* 2>/dev/null | head -1 || true)"
if [ -n "$LATEST" ]; then
  echo "=== LATEST RELEASE BACKUP: $LATEST ==="
  ls -la "$LATEST"
  for f in postgres-full.dump postgres-full.dump.sha256 sha256sums.txt globals.sql roles.sql user-dist.tar.gz; do
    if [ -f "$LATEST/$f" ]; then
      ls -lh "$LATEST/$f"
    fi
  done
  if [ -f "$LATEST/postgres-full.dump" ]; then
    echo "dump age (mtime):"
    stat -c '%y %n' "$LATEST/postgres-full.dump" 2>/dev/null || stat "$LATEST/postgres-full.dump"
    pg_restore -l "$LATEST/postgres-full.dump" >/dev/null 2>&1 && echo "pg_restore -l: OK" || echo "pg_restore -l: FAIL"
  fi
  if [ -f "$LATEST/postgres-full.dump.sha256" ]; then
    (cd "$LATEST" && sha256sum -c postgres-full.dump.sha256) || true
  fi
fi

echo "=== CRON / TIMERS (backup-related) ==="
grep -rE 'mysaloon|pg_dump|backup' /etc/cron.d /etc/cron.daily /etc/cron.weekly 2>/dev/null | head -25 || true
systemctl list-timers --all 2>/dev/null | grep -iE 'certbot|backup|mysaloon' || echo "no matching timers"

echo "=== SYSTEMD mysaloon* ==="
systemctl list-unit-files 'mysaloon*' 2>/dev/null || true

echo "=== JOURNAL ERRORS (24h tail) ==="
journalctl -u mysaloon --since '24 hours ago' -p err --no-pager 2>/dev/null | tail -12 || true
journalctl -u mysaloon-user --since '24 hours ago' -p err --no-pager 2>/dev/null | tail -8 || true

echo "=== MEDIA (size only) ==="
for p in /var/www/mysaloon/media /var/www/mysaloon/source/backend/media; do
  if [ -d "$p" ]; then
    du -sh "$p"
  fi
done

echo "=== LOCAL HEALTH ==="
curl -sS -o /dev/null -w 'api_health=%{http_code}\n' https://api.mysaloon.uz/health/ || true
curl -sS -m 5 -o /dev/null -w 'user_home=%{http_code}\n' https://mysaloon.uz/ || true

echo "=== AUDIT END ==="