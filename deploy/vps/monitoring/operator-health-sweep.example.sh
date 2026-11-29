#!/usr/bin/env bash
# Proposed operator sweep — NOT installed in production without owner approval.
# Install as root cron, e.g. */5 * * * * root /opt/mysaloon/Mybarber/deploy/vps/monitoring/operator-health-sweep.example.sh
# Logs to /var/log/mysaloon-health-sweep.log (create file with 640 perms).
set -euo pipefail

LOG="${MYSALOON_HEALTH_LOG:-/var/log/mysaloon-health-sweep.log}"
THRESH_DISK_PCT="${THRESH_DISK_PCT:-85}"
THRESH_SWAP_MB="${THRESH_SWAP_MB:-1200}"

stamp="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
disk_pct="$(df -P / | awk 'NR==2 {gsub(/%/,"",$5); print $5}')"
mem_avail_kb="$(grep -E '^MemAvailable:' /proc/meminfo | awk '{print $2}')"
swap_used_kb="$(grep -E '^SwapTotal:|^SwapFree:' /proc/meminfo | awk '/SwapTotal/{t=$2} /SwapFree/{print t-$2}')"

api_code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 https://api.mysaloon.uz/health/ || echo 000)"
user_code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 https://mysaloon.uz/ || echo 000)"

redis_ping="$(redis-cli PING 2>/dev/null || echo FAIL)"
pg_ready="$(sudo -u postgres pg_isready -q && echo ready || echo down)"

last_dump=""
if [ -d /var/backups/mysaloon ]; then
  last_dump="$(find /var/backups/mysaloon -maxdepth 1 -name 'mysaloon_*.dump' -printf '%T@ %p\n' 2>/dev/null | sort -n | tail -1 | cut -d' ' -f2-)"
fi
dump_age_h=""
if [ -n "$last_dump" ] && [ -f "$last_dump" ]; then
  now_s="$(date +%s)"
  dump_s="$(stat -c '%Y' "$last_dump")"
  dump_age_h="$(( (now_s - dump_s) / 3600 ))"
fi

line="$stamp disk=${disk_pct}% mem_avail_mb=$((mem_avail_kb/1024)) swap_used_mb=$((swap_used_kb/1024)) api=$api_code user=$user_code redis=$redis_ping pg=$pg_ready dump_age_h=${dump_age_h:-na}"

warn=""
[ "$disk_pct" -ge "$THRESH_DISK_PCT" ] && warn="${warn}DISK "
[ "$swap_used_kb" -ge $((THRESH_SWAP_MB * 1024)) ] && warn="${warn}SWAP "
[ "$api_code" != "200" ] && warn="${warn}API "
[ "$user_code" != "200" ] && warn="${warn}USER "
[ "$redis_ping" != "PONG" ] && warn="${warn}REDIS "
[ "$pg_ready" != "ready" ] && warn="${warn}PG "
if [ -n "${dump_age_h:-}" ] && [ "$dump_age_h" -gt 26 ]; then warn="${warn}BACKUP_STALE "; fi

{
  echo "$line"
  [ -n "$warn" ] && echo "ALERT $stamp $warn"
} >>"$LOG"