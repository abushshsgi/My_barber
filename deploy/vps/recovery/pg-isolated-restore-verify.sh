#!/usr/bin/env bash
# Verify a PostgreSQL custom-format dump in an ISOLATED target (Docker or separate DB name).
# Does NOT connect to mysaloon_db. Requires owner authorization for production-derived artifacts.
set -euo pipefail

usage() {
  echo "Usage: $0 /path/to/artifact.dump [options]" >&2
  echo "  Env: PGHOST (default 127.0.0.1) PGPORT (default 55432) PGUSER PGDATABASE" >&2
  echo "  Env: MYSALOON_RESTORE_DB (default mysaloon_restore_verify_$(date +%Y%m%d))" >&2
  echo "  Env: SKIP_DROP=1 to leave DB for manual inspection" >&2
  exit 1
}

DUMP="${1:-}"
shift || true
[ -n "$DUMP" ] && [ -f "$DUMP" ] || usage

PGHOST="${PGHOST:-127.0.0.1}"
PGPORT="${PGPORT:-55432}"
PGUSER="${PGUSER:-restore_operator}"
export PGPASSWORD="${PGPASSWORD:-restore_test_only}"

RESTORE_DB="${MYSALOON_RESTORE_DB:-mysaloon_restore_verify_$(date +%Y%m%d)}"
EVIDENCE="${MYSALOON_RESTORE_EVIDENCE:-/tmp/mysaloon_restore_verify_$(date +%Y%m%d_%H%M%S).log}"

if [ -f "${DUMP}.sha256" ]; then
  echo "=== SHA256 sidecar ==="
  (cd "$(dirname "$DUMP")" && sha256sum -c "$(basename "$DUMP").sha256")
fi

sha256sum "$DUMP" | tee -a "$EVIDENCE"
echo "=== pg_restore -l (archive readability) ===" | tee -a "$EVIDENCE"
START_LIST="$(date +%s)"
pg_restore -l "$DUMP" >/tmp/mysaloon_restore_list.txt
END_LIST="$(date +%s)"
wc -l /tmp/mysaloon_restore_list.txt | tee -a "$EVIDENCE"
echo "list_duration_s=$((END_LIST - START_LIST))" | tee -a "$EVIDENCE"

psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -v ON_ERROR_STOP=1 \
  -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${RESTORE_DB}' AND pid <> pg_backend_pid();" 2>/dev/null || true
dropdb -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" --if-exists "$RESTORE_DB" 2>/dev/null || true
createdb -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" "$RESTORE_DB"

echo "=== pg_restore (isolated DB: $RESTORE_DB) ===" | tee -a "$EVIDENCE"
START_RESTORE="$(date +%s)"
pg_restore -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$RESTORE_DB" \
  --no-owner --no-acl -j 4 "$DUMP" 2>"$EVIDENCE.restore_stderr" || {
  if grep -qE '^pg_restore: error:' "$EVIDENCE.restore_stderr"; then
  echo "RESTORE_FAILED — see $EVIDENCE.restore_stderr" | tee -a "$EVIDENCE"
  exit 2
  fi
}
END_RESTORE="$(date +%s)"
echo "restore_duration_s=$((END_RESTORE - START_RESTORE))" | tee -a "$EVIDENCE"

echo "=== Schema / migration smoke (read-only) ===" | tee -a "$EVIDENCE"
psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$RESTORE_DB" -v ON_ERROR_STOP=1 <<'SQL' | tee -a "$EVIDENCE"
SELECT count(*) AS django_migrations FROM django_migrations;
SELECT max(id) AS max_migration_id FROM django_migrations;
SELECT to_regclass('public.content_seo_seoarticle') AS seoarticle_table;
SELECT CASE WHEN to_regclass('public.content_seo_seoarticle') IS NOT NULL
  THEN (SELECT count(*) FROM content_seo_seoarticle) END AS seoarticle_rows;
SELECT to_regclass('public.hair_advisor_productaggregationjob') AS aggregation_job_table;
SQL

echo "=== Constraint spot-check ===" | tee -a "$EVIDENCE"
psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$RESTORE_DB" -tAc \
  "SELECT conname FROM pg_constraint WHERE connamespace = 'public'::regnamespace LIMIT 5;" | tee -a "$EVIDENCE"

if [ -d /var/www/mysaloon/source/backend ] && [ -f /var/www/mysaloon/venv/bin/python ]; then
  echo "=== Django application checks (optional, isolated DB) ===" | tee -a "$EVIDENCE"
  echo "Set DATABASE_URL to $RESTORE_DB on approved host before: manage.py check --database default" | tee -a "$EVIDENCE"
else
  echo "django_check=skipped_no_vps_layout" | tee -a "$EVIDENCE"
fi

if [ "${SKIP_DROP:-0}" != "1" ]; then
  dropdb -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" --if-exists "$RESTORE_DB"
  echo "dropped_db=$RESTORE_DB" | tee -a "$EVIDENCE"
fi

echo "EVIDENCE_FILE=$EVIDENCE"
echo "RESTORE_VERIFY_OK=1"