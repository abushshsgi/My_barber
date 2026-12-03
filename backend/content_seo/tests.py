from content_seo.test_admin_content import AdminContentStudioTests  # noqa: F401
from content_seo.test_content_services import (  # noqa: F401
    ArticleServiceTests,
    SeoValidationPersistenceTests,
)
from content_seo.test_content_ai import ContentAiFixtureTests  # noqa: F401
from content_seo.test_content_ai_phase3 import (  # noqa: F401
    BudgetReservationTests,
    ContentAiEnqueueTests,
    ContentAiValidationTests,
)
from content_seo.test_content_ai_worker import ContentAiWorkerRecoveryTests  # noqa: F401
from content_seo.test_content_ai_redis_integration import ContentAiRedisIntegrationTests  # noqa: F401
from content_seo.test_mock_policy import ContentAiMockPolicyTests  # noqa: F401
from content_seo.test_google_integrations import GoogleIntegrationsTests  # noqa: F401
from content_seo.test_scheduler import ScheduledPublishCommandTests  # noqa: F401
from content_seo.test_content_permissions import ContentRolePermissionTests  # noqa: F401
from content_seo.test_public_blog_v340 import (  # noqa: F401
    NewsletterSubscribeTests,
    PublicBlogListApiTests,
    RssBuilderTests,
)
from content_seo.test_content_media import EditorialMediaApiTests  # noqa: F401
from content_seo.test_content_media import EditorialMediaApiTests  # noqa: F401
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from content_seo.models import SeoArticle


class SeoArticlePublicationTests(APITestCase):
    def setUp(self):
        self.draft, _ = SeoArticle.objects.update_or_create(
            slug="virtual-soch-turmagini-sinab-korish",
            locale="uz",
            defaults={
                "title": "Draft",
                "status": SeoArticle.Status.DRAFT,
                "published_at": None,
            },
        )

    def test_public_detail_hides_draft(self):
        res = self.client.get("/api/v1/content/articles/virtual-soch-turmagini-sinab-korish/")
        self.assertEqual(res.status_code, 404)

    def test_preview_flag_is_off_by_default(self):
        res = self.client.get(
            "/api/v1/content/articles/virtual-soch-turmagini-sinab-korish/?preview=1"
        )
        self.assertEqual(res.status_code, 404)

    @override_settings(CONTENT_DRAFT_PREVIEW=True)
    def test_preview_returns_draft_only_when_enabled(self):
        res = self.client.get(
            "/api/v1/content/articles/virtual-soch-turmagini-sinab-korish/?preview=1"
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "draft")
        self.assertEqual(res.json()["published_locales"], [])

    def test_published_locale_is_listed_and_draft_translation_is_not(self):
        SeoArticle.objects.update_or_create(
            slug="virtual-soch-turmagini-sinab-korish",
            locale="en",
            defaults={
                "title": "Live",
                "status": SeoArticle.Status.PUBLISHED,
                "published_at": timezone.now(),
            },
        )
        SeoArticle.objects.update_or_create(
            slug="virtual-soch-turmagini-sinab-korish",
            locale="ru",
            defaults={
                "title": "Draft ru",
                "status": SeoArticle.Status.DRAFT,
                "published_at": None,
            },
        )
        res = self.client.get(
            "/api/v1/content/articles/virtual-soch-turmagini-sinab-korish/?locale=en"
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["published_locales"], ["en"])
        listed = self.client.get("/api/v1/content/articles/?locale=ru")
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed.json(), [])
        live = self.client.get("/api/v1/content/articles/?locale=en")
        self.assertEqual(live.status_code, 200)
        self.assertEqual(live.json()[0]["slug"], "virtual-soch-turmagini-sinab-korish")
        self.assertNotIn("content", live.json()[0])
