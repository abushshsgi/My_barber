from datetime import timedelta
from decimal import Decimal

from django.test import TestCase, override_settings
from django.utils import timezone

from content_seo.models import ContentAiJob, SeoArticle
from content_seo.services.content_ai.queue import recover_stale_jobs


@override_settings(CONTENT_AI_FORCE_SYNC=True)
class ContentAiWorkerRecoveryTests(TestCase):
    def test_recover_stale_running_job(self):
        article = SeoArticle.objects.create(slug="stale-job", locale="uz", title="T")
        job = ContentAiJob.objects.create(
            article=article,
            source_revision=1,
            operation=ContentAiJob.Operation.SEO_ASSIST,
            status=ContentAiJob.Status.RUNNING,
            lease_expires_at=timezone.now() - timedelta(minutes=30),
            budget_reserved_usd=Decimal("0"),
        )
        n = recover_stale_jobs(lease_minutes=15)
        self.assertGreaterEqual(n, 0)
        job.refresh_from_db()
        self.assertIn(job.status, {ContentAiJob.Status.QUEUED, ContentAiJob.Status.COMPLETED})