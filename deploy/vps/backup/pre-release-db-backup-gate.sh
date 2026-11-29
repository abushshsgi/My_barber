#!/usr/bin/env bash
# Exit non-zero if a database-changing release cannot prove full PostgreSQL backup coverage.
# Safe to run read-only on VPS before migrate deploys. No service restarts.
set -euo pipefail

REQUIRE_DB_BACKUP="${REQUIRE_DB_BACKUP:-1}"
MAX_DAILY_AGE_H="${MAX_DAILY_AGE_H:-26}"
BK_ROOT="${MYSALOON_BACKUP_ROOT:-/var/lib/mysaloon/backups}"
DAILY_DIR="${MYSALOON_DAILY_BACKUP_DIR:-/var/backups/mysaloon}"

fail() {
  echo "BACKUP_GATE_FAIL: $*" >&2
  exit 1
}

warn() {
  echo "BACKUP_GATE_WARN: $*" >&2
}

[ "$REQUIRE_DB_BACKUP" = "1" ] || {
  echo "BACKUP_GATE_SKIP require_db_backup=0"
  exit 0
}

latest_release="$(ls -td "${BK_ROOT}"/release-* 2>/dev/null | head -1 || true)"
if [ -z "$latest_release" ]; then
  fail "no release-* directory under $BK_ROOT"
fi

dump="${latest_release}/postgres-full.dump"
if [ ! -f "$dump" ]; then
  fail "latest release missing postgres-full.dump ($latest_release) — frontend-only bundle is not valid for DB migrate rollback"
fi

if [ -f "${latest_release}/postgres-full.dump.sha256" ]; then
  (cd "$latest_release" && sha256sum -c postgres-full.dump.sha256) || fail "postgres-full.dump checksum mismatch"
else
  warn "no postgres-full.dump.sha256 sidecar on $latest_release"
fi

pg_restore -l "$dump" >/dev/null || fail "pg_restore -l failed on $dump"

if [ -d "$DAILY_DIR" ]; then
  last_daily="$(find "$DAILY_DIR" -maxdepth 1 -name 'mysaloon_*.dump' -printf '%T@ %p\n' 2>/dev/null | sort -n | tail -1 | cut -d' ' -f2-)"
  if [ -n "$last_daily" ] && [ -f "$last_daily" ]; then
    now_s="$(date +%s)"
    dump_s="$(stat -c '%Y' "$last_daily" 2>/dev/null || stat -f '%m' "$last_daily")"
    age_h=$(( (now_s - dump_s) / 3600 ))
    if [ "$age_h" -gt "$MAX_DAILY_AGE_H" ]; then
      fail "daily dump stale age_h=$age_h path=$last_daily"
    fi
    echo "daily_dump_ok age_h=$age_h path=$last_daily"
  else
    warn "no daily mysaloon_*.dump under $DAILY_DIR"
  fi
fi

echo "BACKUP_GATE_OK release=$latest_release dump=$dump"