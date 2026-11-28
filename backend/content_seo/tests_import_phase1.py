from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone

from content_seo.models import SeoArticle
from content_seo.phase1_articles import PHASE1


class ImportPhase1ContentTests(TestCase):
    def test_dry_run_does_not_create_rows(self):
        before = SeoArticle.objects.count()
        call_command("import_phase1_content", "--dry-run")
        self.assertEqual(SeoArticle.objects.count(), before)

    def test_import_is_idempotent(self):
        call_command("import_phase1_content")
        count_after_first = SeoArticle.objects.filter(
            slug__in={row["slug"] for row in PHASE1}
        ).count()
        call_command("import_phase1_content")
        self.assertEqual(
            SeoArticle.objects.filter(slug__in={row["slug"] for row in PHASE1}).count(),
            count_after_first,
        )

    def test_skips_published_rows(self):
        slug = "virtual-soch-turmagini-sinab-korish"
        row = SeoArticle.objects.get(slug=slug, locale="uz")
        row.title = "Owner copy"
        row.status = SeoArticle.Status.PUBLISHED
        row.published_at = timezone.now()
        row.save(update_fields=["title", "status", "published_at"])
        call_command("import_phase1_content")
        row = SeoArticle.objects.get(slug=slug, locale="uz")
        self.assertEqual(row.title, "Owner copy")
        self.assertEqual(row.status, SeoArticle.Status.PUBLISHED)