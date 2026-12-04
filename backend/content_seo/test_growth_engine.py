from django.test import TestCase
from django.utils import timezone

from content_seo.models import SeoArticle
from content_seo.services.growth_engine import (
    compute_readiness_score,
    duplicate_content_candidates,
    publishing_queue,
    scan_internal_links,
)


class GrowthEngineTests(TestCase):
    def _article(self, **kwargs) -> SeoArticle:
        defaults = {
            "slug": "test-slug",
            "locale": "uz",
            "title": "Test",
            "seo_title": "SEO Test",
            "meta_description": "Meta desc" * 3,
            "content": "# Sarlavha\n\nUzoq matn " + ("so'z " * 80),
            "workflow_status": SeoArticle.WorkflowStatus.DRAFT,
            "status": SeoArticle.Status.DRAFT,
        }
        defaults.update(kwargs)
        return SeoArticle.objects.create(**defaults)

    def test_readiness_penalizes_missing_meta(self):
        article = self._article(meta_description="")
        score = compute_readiness_score(article)
        self.assertLess(score["readiness_score"], 100)
        self.assertFalse(score["publish_ready"])

    def test_duplicate_detection(self):
        body = "# A\n\n" + ("unique phrase " * 50)
        a = self._article(slug="dup-a", content=body)
        b = self._article(slug="dup-b", content=body)
        dupes = duplicate_content_candidates(a)
        self.assertTrue(any(row["article_id"] == str(b.id) for row in dupes))

    def test_broken_internal_link(self):
        article = self._article(content="[x](/blog/missing-slug)")
        issues = scan_internal_links(article)
        self.assertTrue(any(i["code"] == "broken_internal_link" for i in issues))

    def test_publishing_queue_orders_by_readiness(self):
        self._article(slug="low", meta_description="")
        approved = self._article(
            slug="high",
            workflow_status=SeoArticle.WorkflowStatus.APPROVED,
            approved_at=timezone.now(),
        )
        queue = publishing_queue(limit=10)
        ids = [row["article_id"] for row in queue]
        self.assertIn(str(approved.id), ids)