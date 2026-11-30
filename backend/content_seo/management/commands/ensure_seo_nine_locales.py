"""Ensure 3 SEO topic slugs exist as UZ/RU/EN drafts (never auto-publish)."""

from django.core.management.base import BaseCommand

from content_seo.models import SeoArticle
from content_seo.seo_launch_nine import LAUNCH_COPY, LAUNCH_SLUGS


class Command(BaseCommand):
    help = "Ensure 9 article records (3 topics × 3 locales) remain draft."

    def handle(self, *args, **options):
        created = 0
        for slug in LAUNCH_SLUGS:
            for locale in (SeoArticle.Locale.UZ, SeoArticle.Locale.RU, SeoArticle.Locale.EN):
                copy = LAUNCH_COPY[slug][locale]
                row, was_new = SeoArticle.objects.get_or_create(
                    slug=slug,
                    locale=locale,
                    defaults={
                        "title": copy["title"],
                        "seo_title": copy["seo_title"],
                        "meta_description": copy["meta_description"],
                        "excerpt": copy["excerpt"],
                        "content": copy["content"],
                        "status": SeoArticle.Status.DRAFT,
                        "workflow_status": SeoArticle.WorkflowStatus.DRAFT,
                    },
                )
                if was_new:
                    created += 1
                elif row.status == SeoArticle.Status.PUBLISHED:
                    self.stdout.write(f"SKIP published: {slug}:{locale}")
                else:
                    row.title = copy["title"]
                    row.seo_title = copy["seo_title"]
                    row.meta_description = copy["meta_description"]
                    row.excerpt = copy["excerpt"]
                    row.content = copy["content"]
                    row.workflow_status = SeoArticle.WorkflowStatus.DRAFT
                    row.save(
                        update_fields=[
                            "title",
                            "seo_title",
                            "meta_description",
                            "excerpt",
                            "content",
                            "workflow_status",
                            "updated_at",
                        ]
                    )
        self.stdout.write(self.style.SUCCESS(f"Ensured SEO launch set; created {created} new drafts."))