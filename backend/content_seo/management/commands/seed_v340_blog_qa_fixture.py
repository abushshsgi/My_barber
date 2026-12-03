"""Isolated QA-only published blog fixture for screenshot pipelines — never run on production without flag."""

import os

from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from content_seo.models import SeoArticle
from content_seo.public_content import build_public_snapshot


class Command(BaseCommand):
    help = "Publish isolated v340-qa-editorial-fixture article when MYSALOON_BLOG_QA_FIXTURE=1."

    def handle(self, *args, **options):
        if os.environ.get("MYSALOON_BLOG_QA_FIXTURE") != "1":
            raise CommandError("Set MYSALOON_BLOG_QA_FIXTURE=1 to run this command.")
        slug = "v340-qa-editorial-fixture"
        copy = {
            "title": "QA Editorial Fixture — do not use in production marketing",
            "seo_title": "QA fixture | MySaloon Blog",
            "meta_description": "Isolated QA article for blog visual regression only.",
            "excerpt": "Fixture content for automated screenshots.",
            "content": "## QA\n\nThis article exists only for automated blog QA.\n\n**Not** for public marketing.",
            "category": "engineering",
            "author": "MySaloon QA",
            "author_slug": "mysaloon-editorial",
            "cover_alt": "QA placeholder",
        }
        for locale in ("uz", "ru", "en"):
            obj, _ = SeoArticle.objects.update_or_create(
                slug=slug,
                locale=locale,
                defaults={
                    **copy,
                    "title": f"{copy['title']} ({locale})",
                    "status": SeoArticle.Status.PUBLISHED,
                    "workflow_status": SeoArticle.WorkflowStatus.APPROVED,
                    "published_at": timezone.now(),
                    "approved_at": timezone.now(),
                    "is_featured": True,
                    "homepage_rank": 100,
                },
            )
            obj.published_snapshot = build_public_snapshot(obj)
            obj.save(update_fields=["published_snapshot"])
            self.stdout.write(self.style.SUCCESS(f"QA fixture {obj.slug}/{locale} published"))