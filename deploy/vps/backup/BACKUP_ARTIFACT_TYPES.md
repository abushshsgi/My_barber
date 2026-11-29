# MySaloon backup artifact types

Use the correct artifact for **rollback** vs **disaster recovery**.

| Artifact | Location pattern | Contains DB | Typical use |
| --- | --- | --- | --- |
| **Daily PostgreSQL dump** | `/var/backups/mysaloon/mysaloon_YYYY-MM-DD_*.dump` | Full DB (`pg_dump -Fc`) | DR, point-in-time style recovery (daily RPO) |
| **Release bundle (full)** | `/var/lib/mysaloon/backups/release-*/postgres-full.dump` + sha256 | Full DB + metadata | Pre-migrate / unified release rollback |
| **Release bundle (frontend-only)** | `release-*/user-dist.tar.gz`, `version.json`, git SHAs | **No** `postgres-full.dump` | Nitro dist rollback only — **not** DB recovery |
| **Content SEO slice** | `release-*/content_seo_dumpdata.json`, `content_seo_migrations.txt` | Partial logical export | Content diff / sanity — **not** substitute for full dump |
| **Globals / roles** | `globals.sql`, `roles.sql` (optional in bundle) | Cluster metadata | Restore to empty cluster |
| **Media size marker** | `media-size.txt` | N/A | RPO documentation; media not in DB dump |

## Pre-release policy

| Deploy type | Required before proceed |
| --- | --- |
| Backend with **migrations** | Fresh `postgres-full.dump` in new release dir (`pre-release-backup.sh` + `pg-backup-once.sh`) |
| Frontend-only | `user-dist.tar.gz` sufficient; run DB backup if any doubt about concurrent BE activity |
| Database schema change | Daily dump age **&lt; 26 h** AND release bundle with `postgres-full.dump` |

Gate script: [`pre-release-db-backup-gate.sh`](pre-release-db-backup-gate.sh).