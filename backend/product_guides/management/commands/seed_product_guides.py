from django.core.management.base import BaseCommand
from django.db import transaction

from product_guides.models import (
    Guide,
    GuideStep,
    GuideStepTranslation,
    GuideTranslation,
    GuideVersion,
)
from product_guides.inventory_guides import all_seed_specs


class Command(BaseCommand):
    help = "Seed or refresh published product guides (idempotent per stable_id)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--noinput",
            action="store_true",
            help="No prompts (VPS deploy script compatibility).",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        specs = all_seed_specs()
        self.stdout.write(f"Seeding {len(specs)} guides…")
        for spec in specs:
            guide, _ = Guide.objects.update_or_create(
                stable_id=spec["stable_id"],
                defaults={
                    "audience": spec["audience"],
                    "category": spec.get("category", ""),
                    "route_patterns": spec.get("route_patterns", []),
                    "role_visibility": spec.get("role_visibility", []),
                    "sort_order": spec.get("sort_order", 0),
                    "is_enabled": True,
                    "status": Guide.Status.PUBLISHED,
                },
            )
            version = GuideVersion.objects.create(
                guide=guide,
                version_number=guide.versions.count() + 1,
                notes="seed",
            )
            for locale, block in spec.get("translations", {}).items():
                GuideTranslation.objects.create(
                    version=version,
                    locale=locale,
                    title=block["title"],
                    description=block.get("description", ""),
                    completion_message=block.get("completion_message", ""),
                )
            for idx, step in enumerate(spec.get("steps", [])):
                gs = GuideStep.objects.create(
                    version=version,
                    stable_step_id=step["stable_step_id"],
                    sort_order=idx,
                    step_kind=step.get("step_kind", GuideStep.StepKind.TOOLTIP),
                    target_id=step.get("target_id", ""),
                    route_path=step.get("route_path", ""),
                    allow_skip=step.get("allow_skip", True),
                    meta=step.get("meta") or {},
                )
                for locale, block in step.get("translations", {}).items():
                    GuideStepTranslation.objects.create(
                        step=gs,
                        locale=locale,
                        title=block.get("title", ""),
                        body=block.get("body", ""),
                        primary_cta=block.get("primary_cta", "Keyingi"),
                        secondary_cta=block.get("secondary_cta", "O'tkazib yuborish"),
                    )
            guide.published_version = version
            guide.save(update_fields=["published_version", "status", "updated_at"])
            self.stdout.write(self.style.SUCCESS(f"Seeded {guide.stable_id} v{version.version_number}"))