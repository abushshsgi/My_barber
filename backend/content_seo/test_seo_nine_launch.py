from django.test import TestCase

from content_seo.models import SeoArticle
from content_seo.seo_launch_nine import LAUNCH_COPY, LAUNCH_SLUGS


class SeoNineLaunchCopyTests(TestCase):
    def test_launch_copy_triple_locales(self):
        for slug in LAUNCH_SLUGS:
            block = LAUNCH_COPY[slug]
            for loc in ("uz", "ru", "en"):
                row = block[loc]
                self.assertGreater(len(row["title"]), 10)
                self.assertGreater(len(row["content"]), 80)

    def test_ensure_command_fields_present(self):
        from django.core.management import call_command

        call_command("ensure_seo_nine_locales")
        for slug in LAUNCH_SLUGS:
            for loc in (SeoArticle.Locale.UZ, SeoArticle.Locale.RU, SeoArticle.Locale.EN):
                row = SeoArticle.objects.get(slug=slug, locale=loc)
                self.assertEqual(row.status, SeoArticle.Status.DRAFT)
                self.assertGreater(len(row.content or ""), 60)
                self.assertGreater(len(row.title or ""), 10)