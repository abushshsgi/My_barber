"""Create one published guide per TanStack route file (user/admin/barber) with UZ/RU/EN steps."""

from __future__ import annotations

import re
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from product_guides.models import Guide, GuideStep, GuideStepTranslation, GuideTranslation, GuideVersion
from product_guides.seed_data import LOCALE_CTAS


def _route_from_filename_py(name: str) -> str:
    base = name.replace(".tsx", "")
    if base == "__root":
        return "/"
    path = base.replace(".", "/").replace("$", ":")
    path = re.sub(r"_", "/", path)
    return "/" + path.replace("//", "/")


def _walk(app_rel: str, audience: str, route_prefix: str) -> list[dict]:
    root = Path(settings.BASE_DIR).parent / app_rel / "src" / "routes"
    if not root.is_dir():
        return []
    out: list[dict] = []
    for f in sorted(root.glob("*.tsx")):
        if f.name.startswith("_") and f.name != "__root.tsx":
            continue
        route_path = (route_prefix + _route_from_filename_py(f.name)).replace("//", "/")
        stable = f"{audience}.route.{f.name.replace('.tsx', '').replace('.', '-')}"
        slug_target = route_path.replace(":", "").replace("/", "-").strip("-") or "home"
        out.append(
            {
                "stable_id": stable[:96],
                "audience": audience,
                "category": "routes",
                "route_patterns": [route_path, route_path + "/*"],
                "route_path": route_path,
                "slug_target": slug_target,
            }
        )
    return out


class Command(BaseCommand):
    help = "Seed route-level guides for user/admin/barber apps (idempotent by stable_id)."

    @transaction.atomic
    def handle(self, *args, **options):
        specs = (
            _walk("apps/user", Guide.Audience.USER, "")
            + _walk("apps/admin", Guide.Audience.ADMIN, "/admin")
            + _walk("apps/barber", Guide.Audience.BARBER, "/barber")
        )
        created = 0
        for spec in specs:
            guide, is_new = Guide.objects.get_or_create(
                stable_id=spec["stable_id"],
                defaults={
                    "audience": spec["audience"],
                    "category": spec["category"],
                    "route_patterns": spec["route_patterns"],
                    "sort_order": 100,
                    "is_enabled": True,
                    "status": Guide.Status.PUBLISHED,
                },
            )
            if not is_new and guide.published_version_id:
                continue
            guide.route_patterns = spec["route_patterns"]
            guide.is_enabled = True
            guide.status = Guide.Status.PUBLISHED
            guide.save()
            ver_num = (guide.versions.order_by("-version_number").values_list("version_number", flat=True).first() or 0) + 1
            version = GuideVersion.objects.create(guide=guide, version_number=ver_num, notes="seed_route_guides")
            titles = {
                "uz": f"Sahifa: {spec['route_path']}",
                "ru": f"Страница: {spec['route_path']}",
                "en": f"Page: {spec['route_path']}",
            }
            for loc, title in titles.items():
                GuideTranslation.objects.create(
                    version=version,
                    locale=loc,
                    title=title,
                    description=title,
                    completion_message="",
                )
            step = GuideStep.objects.create(
                version=version,
                stable_step_id="route-overview",
                sort_order=0,
                step_kind=GuideStep.StepKind.SPOTLIGHT,
                target_id=f"guide.target.{spec['slug_target'][:80]}",
                allow_skip=True,
            )
            for loc, title in titles.items():
                GuideStepTranslation.objects.create(
                    step=step,
                    locale=loc,
                    title=title,
                    body=(
                        f"UZ: {spec['route_path']} — maqsad va tugmalarni tekshiring."
                        if loc == "uz"
                        else (
                            f"RU: {spec['route_path']} — проверьте кнопки и назначение."
                            if loc == "ru"
                            else f"EN: {spec['route_path']} — review purpose and controls."
                        )
                    ),
                    primary_cta=LOCALE_CTAS[loc]["primary_cta"],
                    secondary_cta=LOCALE_CTAS[loc]["secondary_cta"],
                )
            guide.published_version = version
            guide.save(update_fields=["published_version", "updated_at"])
            created += 1
        self.stdout.write(self.style.SUCCESS(f"Route guides published: {created} (scanned {len(specs)} routes)"))