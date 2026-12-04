# MySaloon v3.5.0 — analytics setup

## First-party (always on)

- Ingest: `POST /api/v1/analytics/events/`
- Admin funnels: `/api/v1/admin/analytics/funnel/`, `/funnel/growth/`, `/funnel/booking/`
- GA4-style aliases normalized server-side (`analytics/event_aliases.py`)

## Google Search Console + GA4

**Status:** Disconnected unless env is set (unchanged from v3.4).

Required env (see `backend/config/settings.py`):

- `GOOGLE_GSC_PROPERTY_URL`
- `GOOGLE_GA4_PROPERTY_ID`
- `GOOGLE_GSC_SERVICE_ACCOUNT_JSON` or `_FILE` (GA4 may share account)

Admin UI: **Content Studio → SEO** (`/admin/content/seo-analytics`).

Sync: `POST /api/v1/admin/content/analytics/sync/` with `{ "target": "gsc" | "ga4" | "all" }`.

**Live sync:** unverified in this workspace (no production Google credentials in repo).

## Growth events

| Spec name | Stored name |
|-----------|-------------|
| sign_up | registration_completed |
| tryon_started | ai_generation_requested |
| begin_checkout | payment_initiated |
| booking_started | catalog_opened (alias) |

Booking funnel uses `salon_list_viewed` (map) and `booking_flow_started` (booking route).

## Experiments

Configure optional buckets in Django settings:

```python
GROWTH_EXPERIMENTS = {
  "checkout_cta_v1": {"control_pct": 50},
}
```

Resolve via `analytics.experiments.list_experiments(visitor_key)`.