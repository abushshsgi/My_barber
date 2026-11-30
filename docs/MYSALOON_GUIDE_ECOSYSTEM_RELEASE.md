# MySaloon guide ecosystem release (coordinator)

**Baseline verified:** backend `7d74c73d` → new work uncommitted at push time.

**Status:** Guide engine backend + shared UI shipped; user/admin wired; user build OK; admin build OK; backend tests `product_guides` 4/4 OK.

**Deploy (after push):** Railway migrations include `product_guides.0001_initial` + run `seed_product_guides` on deploy; VPS user + admin frontends; mobile OTA separate channel.

**Integrations:** GSC/GA4 API + disconnected UI honest; live metrics need `GOOGLE_*` env. Content AI circular import fixed.

**Remaining:** Expand seed to every route; mobile native tour UI; production seed command on Railway; physical mobile QA waived.