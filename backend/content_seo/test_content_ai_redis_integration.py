"""Redis E2E for Content AI queue — uses isolated DB index (e.g. REDIS_URL .../15)."""

import os
import unittest
from decimal import Decimal

from django.test import TestCase, override_settings

from config.redis_url import get_redis_url, normalize_redis_url
from content_seo.models import ContentAiJob, SeoArticle
from content_seo.services.content_ai.queue import QUEUE_KEY, enqueue_job_id, is_queue_enabled, queue_health


def _redis_ready() -> bool:
    url = normalize_redis_url(os.environ.get("REDIS_URL") or "redis://127.0.0.1:6379/15")
    if not url:
        return False
    try:
        import redis

        client = redis.from_url(url, socket_connect_timeout=2, socket_timeout=2)
        client.ping()
        return True
    except Exception:
        return False


@unittest.skipUnless(_redis_ready(), "Local Redis required (REDIS_URL or redis://127.0.0.1:6379/15)")
@override_settings(
    CONTENT_AI_QUEUE_ENABLED=True,
    CONTENT_AI_FORCE_SYNC=False,
    CONTENT_AI_FIXTURE_MODE=True,
)
class ContentAiRedisIntegrationTests(TestCase):
    def setUp(self):
        if not get_redis_url():
            os.environ["REDIS_URL"] = "redis://127.0.0.1:6379/15"
        try:
            import redis

            client = redis.from_url(get_redis_url(), socket_connect_timeout=2, socket_timeout=2)
            client.delete(QUEUE_KEY)
        except Exception:
            pass

    def test_queue_enabled_and_enqueue(self):
        self.assertTrue(is_queue_enabled())
        article = SeoArticle.objects.create(slug="redis-queue-test", locale="uz", title="R")
        job = ContentAiJob.objects.create(
            article=article,
            source_revision=1,
            operation=ContentAiJob.Operation.SEO_ASSIST,
            status=ContentAiJob.Status.QUEUED,
            budget_reserved_usd=Decimal("0"),
        )
        self.assertTrue(enqueue_job_id(str(job.id)))
        health = queue_health()
        self.assertTrue(health["redis"])
        self.assertGreaterEqual(health["depth"], 1)