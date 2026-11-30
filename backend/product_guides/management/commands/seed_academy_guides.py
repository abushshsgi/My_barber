from django.core.management.base import BaseCommand
from django.db import transaction

from product_guides.models import Guide, GuideStep, GuideStepTranslation, GuideTranslation, GuideVersion


STARTER = [
    {
        "stable_id": "user-home-welcome",
        "audience": Guide.Audience.USER,
        "category": "onboarding",
        "routes": ["/", "/uz", "/ru", "/en"],
        "title": {"uz": "MySaloon bosh sahifa", "ru": "Главная MySaloon", "en": "MySaloon home"},
        "steps": [
            {
                "id": "welcome",
                "kind": GuideStep.StepKind.WELCOME,
                "body": {
                    "uz": "Salonlarni toping, Morf AI try-on va Hair Advisor bilan tanishing.",
                    "ru": "Найдите салоны, попробуйте Morf AI try-on и Hair Advisor.",
                    "en": "Find salons, try Morf AI try-on and Hair Advisor.",
                },
            },
        ],
    },
    {
        "stable_id": "admin-content-studio",
        "audience": Guide.Audience.ADMIN,
        "category": "academy",
        "routes": ["/admin/content", "/admin/content/articles"],
        "title": {"uz": "Content Studio", "ru": "Content Studio", "en": "Content Studio"},
        "steps": [
            {
                "id": "studio-overview",
                "kind": GuideStep.StepKind.SPOTLIGHT,
                "target_id": "content-studio-nav",
                "body": {
                    "uz": "Maqola rejalari, SEO tekshiruv va AI generatsiya shu yerda.",
                    "ru": "Статьи, SEO-проверка и AI-генерация здесь.",
                    "en": "Articles, SEO checks and AI generation live here.",
                },
            },
        ],
    },
]


class Command(BaseCommand):
    help = "Seed starter product guides for user/admin academy"

    @transaction.atomic
    def handle(self, *args, **options):
        created = 0
        for spec in STARTER:
            guide, _ = Guide.objects.get_or_create(
                stable_id=spec["stable_id"],
                defaults={
                    "audience": spec["audience"],
                    "category": spec["category"],
                    "route_patterns": spec["routes"],
                    "status": Guide.Status.PUBLISHED,
                    "is_enabled": True,
                },
            )
            guide.route_patterns = spec["routes"]
            guide.status = Guide.Status.PUBLISHED
            guide.is_enabled = True
            guide.save()
            ver_num = (guide.versions.order_by("-version_number").values_list("version_number", flat=True).first() or 0) + 1
            version = GuideVersion.objects.create(
                guide=guide,
                version_number=ver_num,
                notes="seed_academy_guides",
            )
            for loc, title in spec["title"].items():
                GuideTranslation.objects.create(
                    version=version,
                    locale=loc,
                    title=title,
                    description=title,
                )
            for idx, step in enumerate(spec["steps"]):
                gs = GuideStep.objects.create(
                    version=version,
                    stable_step_id=step["id"],
                    sort_order=idx,
                    step_kind=step["kind"],
                    target_id=step.get("target_id", ""),
                )
                for loc, body in step["body"].items():
                    GuideStepTranslation.objects.create(
                        step=gs,
                        locale=loc,
                        title=spec["title"].get(loc, ""),
                        body=body,
                    )
            guide.published_version = version
            guide.save(update_fields=["published_version", "updated_at"])
            created += 1
        self.stdout.write(self.style.SUCCESS(f"Seeded/updated {created} guides"))