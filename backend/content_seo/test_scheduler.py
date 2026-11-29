from datetime import timedelta
from unittest.mock import patch

from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone

from content_seo.models import SeoArticle


class ScheduledPublishCommandTests(TestCase):
    def _article(self) -> SeoArticle:
        return SeoArticle.objects.create(
            slug="scheduler-test-slug",
            locale="uz",
            title="Scheduler test title long enough",
            seo_title="Scheduler test | MySaloon",
            meta_description="Meta description for scheduler tests with enough length.",
            content="# Heading\n\nBody paragraph for scheduler.",
            cover_alt="Cover alt text",
            workflow_status=SeoArticle.WorkflowStatus.SCHEDULED,
            status=SeoArticle.Status.DRAFT,
            scheduled_publish_at=timezone.now() - timedelta(minutes=1),
        )

    def test_publishes_due_scheduled_article(self):
        article = self._article()
        article.workflow_status = SeoArticle.WorkflowStatus.APPROVED
        article.save(update_fields=["workflow_status"])
        article.workflow_status = SeoArticle.WorkflowStatus.SCHEDULED
        article.save(update_fields=["workflow_status"])
        call_command("publish_scheduled_content")
        article.refresh_from_db()
        self.assertEqual(article.status, SeoArticle.Status.PUBLISHED)
        self.assertIsNotNone(article.published_snapshot)

    def test_idempotent_second_run(self):
        article = self._article()
        article.workflow_status = SeoArticle.WorkflowStatus.APPROVED
        article.save(update_fields=["workflow_status"])
        with patch("django.utils.timezone.now", return_value=timezone.now() - timedelta(hours=1)):
            call_command("publish_scheduled_content")
        article.refresh_from_db()
        rev = article.content_revision
        call_command("publish_scheduled_content")
        article.refresh_from_db()
        self.assertEqual(article.content_revision, rev)

    def test_cancel_schedule_prevents_publish(self):
        article = self._article()
        article.workflow_status = SeoArticle.WorkflowStatus.APPROVED
        article.save()
        article.workflow_status = SeoArticle.WorkflowStatus.SCHEDULED
        article.save()
        from content_seo.services.article_service import apply_workflow_action

        apply_workflow_action(article, "cancel_schedule", {})
        call_command("publish_scheduled_content")
        article.refresh_from_db()
        self.assertEqual(article.status, SeoArticle.Status.DRAFT)

    def test_future_schedule_not_published(self):
        article = self._article()
        article.scheduled_publish_at = timezone.now() + timedelta(days=1)
        article.workflow_status = SeoArticle.WorkflowStatus.APPROVED
        article.save()
        article.workflow_status = SeoArticle.WorkflowStatus.SCHEDULED
        article.scheduled_publish_at = timezone.now() + timedelta(days=1)
        article.save()
        call_command("publish_scheduled_content")
        article.refresh_from_db()
        self.assertEqual(article.status, SeoArticle.Status.DRAFT)