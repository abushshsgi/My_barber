#!/usr/bin/env bash
# Content Studio — isolated PostgreSQL CI (no production, no SQLite fallback).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PGHOST="${POSTGRES_HOST:-localhost}"
PGPORT="${POSTGRES_PORT:-5432}"
PGUSER="${POSTGRES_USER:-content_ci}"
PGPASSWORD="${POSTGRES_PASSWORD:-content_ci_secret}"
export PGPASSWORD

PSQL=(psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -v ON_ERROR_STOP=1)

echo "=== PostgreSQL engine version ==="
"${PSQL[@]}" -d postgres -tAc "SELECT version();"

run_django() {
  local dbname="$1"
  shift
  export DATABASE_URL="postgresql://${PGUSER}:${PGPASSWORD}@${PGHOST}:${PGPORT}/${dbname}"
  unset MYSALOON_FORCE_SQLITE_TESTS
  python - "$@" <<'PY'
import os, sys
import django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()
from django.db import connection
assert connection.vendor == "postgresql", f"Expected postgresql, got {connection.vendor}"
PY
  python manage.py "$@"
}

drop_create() {
  local dbname="$1"
  "${PSQL[@]}" -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${dbname}' AND pid <> pg_backend_pid();" || true
  "${PSQL[@]}" -d postgres -c "DROP DATABASE IF EXISTS \"${dbname}\";"
  "${PSQL[@]}" -d postgres -c "CREATE DATABASE \"${dbname}\";"
}

verify_phase1_drafts() {
  export DATABASE_URL="postgresql://${PGUSER}:${PGPASSWORD}@${PGHOST}:${PGPORT}/${1}"
  python - <<'PY'
import os, django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()
from content_seo.models import SeoArticle
from content_seo.phase1_articles import PHASE1
for row in PHASE1:
    if not SeoArticle.objects.filter(slug=row["slug"], locale=row["locale"]).exists():
        raise SystemExit(f"Missing Phase 1 row {row['slug']}:{row['locale']}")
phase1_qs = SeoArticle.objects.filter(
    slug__in={r["slug"] for r in PHASE1},
    locale__in={r["locale"] for r in PHASE1},
)
if phase1_qs.count() != len(PHASE1):
    raise SystemExit(f"Expected {len(PHASE1)} Phase 1 rows, found {phase1_qs.count()}")
if phase1_qs.filter(status="published").exists():
    raise SystemExit("Unexpected published Phase 1 row")
print(f"Phase 1 OK: rows={len(PHASE1)}, published=0")
PY
}

FRESH_DB="mysaloon_content_ci_fresh"
UPGRADE_DB="mysaloon_content_ci_upgrade"
TEST_DB="mysaloon_content_ci_test"

echo "=== Clean migration path (0001 → latest) ==="
drop_create "$FRESH_DB"
run_django "$FRESH_DB" migrate --noinput
verify_phase1_drafts "$FRESH_DB"

echo "=== Upgrade path (0001 → 0005, then → latest) ==="
drop_create "$UPGRADE_DB"
run_django "$UPGRADE_DB" migrate --noinput
run_django "$UPGRADE_DB" migrate content_seo 0005_phase1_locale_editorial --noinput

export DATABASE_URL="postgresql://${PGUSER}:${PGPASSWORD}@${PGHOST}:${PGPORT}/${UPGRADE_DB}"
python - <<'PY'
import os, django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()
from content_seo.models import SeoArticle
from content_seo.phase1_articles import PHASE1
pairs = {(r["slug"], r["locale"]) for r in PHASE1}
ids = list(
    SeoArticle.objects.filter(
        slug__in={s for s, _ in pairs},
        locale__in={l for _, l in pairs},
    )
    .order_by("slug", "locale")
    .values_list("id", flat=True)
)
open("/tmp/content_ci_phase1_ids.txt", "w").write("\n".join(str(i) for i in ids))
print(f"Snapshot {len(ids)} Phase 1 article ids at 0005")
PY

verify_phase1_drafts "$UPGRADE_DB"
run_django "$UPGRADE_DB" migrate --noinput

python - <<'PY'
import os, django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()
from content_seo.models import SeoArticle
from content_seo.phase1_articles import PHASE1
pairs = {(r["slug"], r["locale"]) for r in PHASE1}
before = open("/tmp/content_ci_phase1_ids.txt").read().splitlines()
after = [
    str(i)
    for i in SeoArticle.objects.filter(
        slug__in={s for s, _ in pairs},
        locale__in={l for _, l in pairs},
    )
    .order_by("slug", "locale")
    .values_list("id", flat=True)
]
if before != after:
    raise SystemExit("Phase 1 article ids changed after upgrade migrations 0006–0009")
print("Phase 1 article identifiers preserved across 0006–0009")
PY
verify_phase1_drafts "$UPGRADE_DB"

echo "=== Django integration tests on PostgreSQL ==="
drop_create "$TEST_DB"
export TEST_DATABASE_URL="postgresql://${PGUSER}:${PGPASSWORD}@${PGHOST}:${PGPORT}/${TEST_DB}"
export DATABASE_URL="$TEST_DATABASE_URL"
unset MYSALOON_FORCE_SQLITE_TESTS
python - <<'PY'
import os, django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()
from django.db import connection
assert connection.vendor == "postgresql"
PY
python manage.py test content_seo --verbosity=1

echo "=== Content Studio PostgreSQL CI: PASS ==="