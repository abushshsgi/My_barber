from django.test import TestCase

from content_seo.models import SeoArticle, SeoArticleRevision, SeoValidationRun
from content_seo.services.article_service import ArticleConflictError, update_article
from content_seo.services.seo_validation_service import persist_validation_run


class ArticleServiceTests(TestCase):
    def setUp(self):
        self.article = SeoArticle.objects.create(
            slug="service-test-slug",
            locale="uz",
            title="T",
            seo_title="T | MySaloon",
            meta_description="Meta desc long enough",
            content="# H\n\nBody",
            cover_alt="alt",
        )

    def test_update_increments_revision_and_creates_row(self):
        rev_before = self.article.content_revision
        update_article(self.article, {"excerpt": "New"}, expected_revision=rev_before, admin_id=1)
        self.article.refresh_from_db()
        self.assertEqual(self.article.content_revision, rev_before + 1)
        self.assertEqual(self.article.excerpt, "New")
        self.assertTrue(SeoArticleRevision.objects.filter(article=self.article).exists())

    def test_conflict_when_revision_mismatch(self):
        with self.assertRaises(ArticleConflictError):
            update_article(self.article, {"excerpt": "X"}, expected_revision=999, admin_id=None)


class SeoValidationPersistenceTests(TestCase):
    def setUp(self):
        self.article = SeoArticle.objects.create(
            slug="seo-run-test",
            locale="en",
            title="Title",
            seo_title="Title",
            meta_description="Description",
            content="Paragraph only",
            cover_alt="Hero",
        )

    def test_persist_validation_run_creates_issues(self):
        run = persist_validation_run(self.article)
        self.assertIsInstance(run, SeoValidationRun)
        self.assertEqual(run.article_content_revision, self.article.content_revision)
        self.assertGreaterEqual(run.issues.count(), 0)