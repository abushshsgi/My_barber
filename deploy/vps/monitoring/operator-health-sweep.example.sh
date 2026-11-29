#!/usr/bin/env bash
# Proposed operator sweep — NOT installed in production without owner approval.
# Install as root cron, e.g. */5 * * * * root /usr/local/bin/mysaloon-health-sweep.sh
set -euo pipefail

ENV_FILE="${MYSALOON_HEALTH_ENV:-/etc/mysaloon/health-sweep.env}"
if [ -f "$ENV_FILE" ]; then
  # shellcheck disable=SC1090
  set -a && source "$ENV_FILE" && set +a
fi

LOG="${MYSALOON_HEALTH_LOG:-/var/log/mysaloon-health-sweep.log}"
THRESH_DISK_PCT="${THRESH_DISK_PCT:-85}"
THRESH_SWAP_MB="${THRESH_SWAP_MB:-1200}"
THRESH_MEM_AVAIL_MB="${THRESH_MEM_AVAIL_MB:-256}"
THRESH_BACKUP_AGE_H="${THRESH_BACKUP_AGE_H:-26}"
THRESH_AGG_WORKER_ERR_1H="${THRESH_AGG_WORKER_ERR_1H:-3}"
THRESH_MORPH_ERR_1H="${THRESH_MORPH_ERR_1H:-10}"
THRESH_SCHEDULE_OVERDUE="${THRESH_SCHEDULE_OVERDUE:-1}"

HEALTH_URL="${MYSALOON_HEALTH_URL:-https://api.mysaloon.uz/health/}"
USER_URL="${MYSALOON_USER_HOME_URL:-https://mysaloon.uz/}"
ADMIN_URL="${MYSALOON_ADMIN_URL:-https://admin.mysaloon.uz/}"
DB_NAME="${MYSALOON_DB_NAME:-mysaloon_db}"

stamp="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
disk_pct="$(df -P / | awk 'NR==2 {gsub(/%/,"",$5); print $5}')"
mem_avail_kb="$(grep -E '^MemAvailable:' /proc/meminfo | awk '{print $2}')"
swap_used_kb="$(grep -E '^SwapTotal:|^SwapFree:' /proc/meminfo | awk '/SwapTotal/{t=$2} /SwapFree/{print t-$2}')"

api_code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "$HEALTH_URL" || echo 000)"
user_code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "$USER_URL" || echo 000)"
admin_code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 "$ADMIN_URL" || echo 000)"

redis_ping="$(redis-cli PING 2>/dev/null || echo FAIL)"
pg_ready="$(sudo -u postgres pg_isready -q && echo ready || echo down)"

last_dump=""
if [ -d /var/backups/mysaloon ]; then
  last_dump="$(find /var/backups/mysaloon -maxdepth 1 -name 'mysaloon_*.dump' -printf '%T@ %p\n' 2>/dev/null | sort -n | tail -1 | cut -d' ' -f2-)"
fi
dump_age_h="na"
if [ -n "$last_dump" ] && [ -f "$last_dump" ]; then
  now_s="$(date +%s)"
  dump_s="$(stat -c '%Y' "$last_dump")"
  dump_age_h="$(( (now_s - dump_s) / 3600 ))"
fi

agg_err_1h="$(journalctl -u mysaloon-hair-aggregation-worker.service --since '1 hour ago' -p err --no-pager 2>/dev/null | wc -l | tr -d ' ')"
morph_err_1h="$(journalctl -u mysaloon --since '1 hour ago' --no-pager 2>/dev/null | grep -ciE 'morph|tryon|runware|openai.*error|provider.*fail' || echo 0)"
sched_overdue="$(sudo -u postgres psql -d "$DB_NAME" -tAc \
  "SELECT count(*) FROM content_seo_seoarticle WHERE workflow_status = 'scheduled' AND scheduled_publish_at IS NOT NULL AND scheduled_publish_at < now() - interval '2 hours';" 2>/dev/null | tr -d ' ' || echo na)"

agg_state="$(systemctl is-active mysaloon-hair-aggregation-worker.service 2>/dev/null || echo unknown)"

line="$stamp disk=${disk_pct}% mem_avail_mb=$((mem_avail_kb/1024)) swap_used_mb=$((swap_used_kb/1024)) api=$api_code user=$user_code admin=$admin_code redis=$redis_ping pg=$pg_ready dump_age_h=$dump_age_h agg_worker=$agg_state agg_err_1h=$agg_err_1h morph_err_1h=$morph_err_1h sched_overdue=$sched_overdue"

warn=""
[ "$disk_pct" -ge "$THRESH_DISK_PCT" ] && warn="${warn}DISK "
[ "$swap_used_kb" -ge $((THRESH_SWAP_MB * 1024)) ] && warn="${warn}SWAP "
[ "$mem_avail_kb" -lt $((THRESH_MEM_AVAIL_MB * 1024)) ] && warn="${warn}MEMORY "
[ "$api_code" != "200" ] && warn="${warn}API "
[ "$user_code" != "200" ] && warn="${warn}USER "
case "$admin_code" in 200|301|302) ;; *) warn="${warn}ADMIN " ;; esac
[ "$redis_ping" != "PONG" ] && warn="${warn}REDIS "
[ "$pg_ready" != "ready" ] && warn="${warn}PG "
if [ "$dump_age_h" != "na" ] && [ "$dump_age_h" -gt "$THRESH_BACKUP_AGE_H" ]; then warn="${warn}BACKUP_STALE "; fi
if [ "$agg_err_1h" -gt "$THRESH_AGG_WORKER_ERR_1H" ] 2>/dev/null; then warn="${warn}AGG_WORKER "; fi
if [ "$morph_err_1h" -gt "$THRESH_MORPH_ERR_1H" ] 2>/dev/null; then warn="${warn}AI_FAILURES "; fi
if [ "$sched_overdue" != "na" ] && [ "${sched_overdue:-0}" -ge "$THRESH_SCHEDULE_OVERDUE" ] 2>/dev/null; then warn="${warn}SCHED_PUBLISH "; fi

{
  echo "$line"
  if [ -n "$warn" ]; then
    echo "ALERT $stamp $warn"
    if [ -n "${ALERT_EMAIL:-}" ] && command -v mailx >/dev/null 2>&1; then
      echo "$line" | mailx -s "MySaloon ALERT: $warn" "$ALERT_EMAIL" 2>/dev/null || true
    fi
    if [ -n "${ALERT_TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${ALERT_TELEGRAM_CHAT_ID:-}" ]; then
      curl -sS -X POST "https://api.telegram.org/bot${ALERT_TELEGRAM_BOT_TOKEN}/sendMessage" \
        -d "chat_id=${ALERT_TELEGRAM_CHAT_ID}" \
        --data-urlencode "text=MySaloon ALERT $warn $line" >/dev/null 2>&1 || true
    fi
  fi
} >>"$LOG"