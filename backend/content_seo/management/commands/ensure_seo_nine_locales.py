"""Ensure 3 SEO topic slugs exist as UZ/RU/EN drafts (never auto-publish)."""

from django.core.management.base import BaseCommand

from content_seo.models import SeoArticle

TOPICS = (
    "ai-orqali-soch-turmagini-ozgartirish",
    "virtual-soch-turmagini-sinab-korish",
    "erkaklar-soch-turmaklari-katalogi",
)


class Command(BaseCommand):
    help = "Ensure 9 article records (3 topics × 3 locales) remain draft."

    def handle(self, *args, **options):
        created = 0
        for slug in TOPICS:
            for locale in (SeoArticle.Locale.UZ, SeoArticle.Locale.RU, SeoArticle.Locale.EN):
                row, was_new = SeoArticle.objects.get_or_create(
                    slug=slug,
                    locale=locale,
                    defaults={
                        "title": f"{slug} ({locale})",
                        "status": SeoArticle.Status.DRAFT,
                        "workflow_status": SeoArticle.WorkflowStatus.DRAFT,
                    },
                )
                if was_new:
                    created += 1
                elif row.status == SeoArticle.Status.PUBLISHED:
                    self.stdout.write(f"SKIP published: {slug}:{locale}")
                else:
                    row.workflow_status = SeoArticle.WorkflowStatus.DRAFT
                    row.save(update_fields=["workflow_status", "updated_at"])
        self.stdout.write(self.style.SUCCESS(f"Ensured SEO launch set; created {created} new drafts."))