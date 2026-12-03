#!/usr/bin/env bash
# One-shot production backup before unified release. No secrets printed.
set -euo pipefail
TS=$(date +%Y%m%d-%H%M%S)
BK="/var/lib/mysaloon/backups/release-${TS}"
PG_DB="${MYSALOON_PG_DB:-mysaloon_db}"
BK_OWNER="${MYSALOON_BACKUP_OWNER:-postgres}"
BK_GROUP="${MYSALOON_BACKUP_GROUP:-postgres}"
install -d -m 750 -o "$BK_OWNER" -g "$BK_GROUP" /var/lib/mysaloon/backups
umask 077
mkdir -p "$BK"
chown "$BK_OWNER:$BK_GROUP" "$BK"
chmod 770 "$BK"
echo "$BK" > /tmp/mysaloon_last_backup_path.txt
cp -a /var/lib/mysaloon/deployed-sha "$BK/" 2>/dev/null || true
git -C /opt/mysaloon/Mybarber rev-parse HEAD > "$BK/frontend-git-sha.txt"
git -C /var/www/mysaloon/source rev-parse HEAD > "$BK/backend-git-sha.txt"
cp /opt/mysaloon/Mybarber/apps/user/dist/client/version.json "$BK/version.json" 2>/dev/null || true
tar -czf "$BK/user-dist.tar.gz" -C /opt/mysaloon/Mybarber/apps/user dist
cd /var/www/mysaloon/source/backend
/var/www/mysaloon/venv/bin/python manage.py showmigrations content_seo > "$BK/content_seo_migrations.txt"
/var/www/mysaloon/venv/bin/python manage.py dumpdata content_seo > "$BK/content_seo_dumpdata.json"

echo "=== PostgreSQL full backup (${PG_DB}) ==="
sudo -u postgres pg_dump -Fc -f "${BK}/postgres-full.dump" "${PG_DB}"
pg_restore -l "${BK}/postgres-full.dump" > "${BK}/postgres-full.restore-list.txt"

{
  sha256sum "${BK}/postgres-full.dump"
  sha256sum "${BK}/user-dist.tar.gz"
  sha256sum "${BK}/content_seo_dumpdata.json" 2>/dev/null || true
} > "${BK}/checksums.sha256"

chown "$BK_OWNER:$BK_GROUP" \
  "${BK}/postgres-full.dump" \
  "${BK}/content_seo_dumpdata.json" \
  "${BK}/content_seo_migrations.txt" \
  "${BK}/user-dist.tar.gz" 2>/dev/null || true
chmod 640 "${BK}/postgres-full.dump" "${BK}/content_seo_dumpdata.json" 2>/dev/null || true
chmod 750 "$BK"

du -sh "${BK}/postgres-full.dump" "${BK}/user-dist.tar.gz"
ls -la "$BK"
echo "BACKUP_DIR=$BK"