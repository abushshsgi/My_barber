#!/usr/bin/env bash
# One-shot PostgreSQL + globals backup into an existing or new release dir.
# Called by pre-release-backup or daily cron (after owner enables timer).
# No secrets printed.
set -euo pipefail

BK="${1:-}"
if [ -z "$BK" ]; then
  TS="$(date +%Y%m%d-%H%M%S)"
  BK="/var/lib/mysaloon/backups/release-${TS}"
fi
mkdir -p "$BK"
chmod 750 "$BK" 2>/dev/null || true

DB_NAME="${MYSALOON_DB_NAME:-mysaloon_db}"
DUMP="$BK/postgres-full.dump"

sudo -u postgres pg_dump -Fc --no-owner --no-acl "$DB_NAME" >"$DUMP"
sha256sum "$DUMP" >"$BK/postgres-full.dump.sha256"
pg_restore -l "$DUMP" >/dev/null

sudo -u postgres pg_dumpall --globals-only >"$BK/globals.sql" 2>"$BK/globals.stderr" || true
sudo -u postgres pg_dumpall --roles-only >"$BK/roles.sql" 2>"$BK/roles.stderr" || true

if [ -d /var/www/mysaloon/media ]; then
  du -sh /var/www/mysaloon/media >"$BK/media-size.txt"
elif [ -d /var/www/mysaloon/source/backend/media ]; then
  du -sh /var/www/mysaloon/source/backend/media >"$BK/media-size.txt"
fi

dump_bytes="$(stat -c '%s' "$DUMP" 2>/dev/null || stat -f '%z' "$DUMP" 2>/dev/null || echo 0)"
cat >"$BK/BACKUP_MANIFEST.json" <<EOF
{"created_utc":"$(date -u +%Y-%m-%dT%H:%M:%SZ)","db_name":"$DB_NAME","postgres_full_dump":"postgres-full.dump","postgres_dump_bytes":$dump_bytes,"artifact_class":"full_recovery"}
EOF

ls -lh "$DUMP"
echo "BACKUP_DIR=$BK"
echo "POSTGRES_DUMP_OK=1"