# External monitoring options (not purchased / not activated)

Complements on-VPS [`operator-health-sweep.example.sh`](operator-health-sweep.example.sh). Choose **one** external layer plus VPS sweep — no customer data leaves the VPS in these checks.

## Recommended probe matrix

| Probe | URL / target | Interval | Notes |
| --- | --- | --- | --- |
| User HTTP | `https://mysaloon.uz/` | 5 min | 200 + optional keyword `MySaloon` |
| API | `https://api.mysaloon.uz/health/` | 5 min | JSON `ok: true` |
| Admin | `https://admin.mysaloon.uz/` | 15 min | 200/302 |
| TLS expiry | all three hosts | daily | Alert **30 d** before expiry (certbot also on host) |

## SaaS options (evaluation only)

| Option | HTTPS probes | Redis/PG/disk | Encrypted off-site backup | Cost |
| --- | --- | --- | --- | --- |
| **UptimeRobot** (free tier) | Yes | No | No | Free limited monitors |
| **Better Stack / Hetrix** | Yes | No | No | Paid tiers |
| **Grafana Cloud + Alloy** | Yes (synthetic) | Agent on VPS | No | Paid |
| **Healthchecks.io** | Cron ping URL | Via sweep curl | No | Free cron pings |

**VPS-internal signals** (Redis, PostgreSQL, disk, backup age, worker journals) stay in health-sweep — external probes cannot replace them without installing an agent (not done in this pass).

## Wiring health-sweep → external (optional)

1. Deploy sweep script; on `ALERT` line, `curl` Healthchecks.io ping URL (fail vs success URLs).
2. Do **not** embed secrets in git — store ping URLs in `/etc/mysaloon/health-sweep.env`.

## TLS monitoring without credentials

From any workstation:

```bash
echo | openssl s_client -connect mysaloon.uz:443 -servername mysaloon.uz 2>/dev/null | openssl x509 -noout -dates
```

**2026-11-30 VPS audit:** certs valid **61–67 days** remaining (Let's Encrypt).