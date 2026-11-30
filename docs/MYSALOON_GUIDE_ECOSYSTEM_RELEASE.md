# MySaloon guide ecosystem — VPS production

**Baseline:** `f4c93402` (Content AI P1 / academy) + `08ad0eb0` (guide engine) preserved on `main`.

**Backend:** `/var/www/mysaloon/source` → `deploy/vps/deploy-backend.sh` (migrate, `seed_product_guides --noinput`, restart `mysaloon.service`).

**Frontends:** `/opt/mysaloon/Mybarber` → `deploy/vps/deploy-frontends.sh all`.

**Guides:** Inventory-driven seeds (~290+ routes, UZ/RU/EN), function-specific spotlight targets (morf/scanner/care/explore/barber/admin), icons/anim meta, admin editor at `/admin/academy/guides/editor`.

**Verify:** `curl https://api.mysaloon.uz/health/`; `GET /api/v1/product-guides/help-center/?audience=user&locale=uz`; user `/help-center`; admin Academy.