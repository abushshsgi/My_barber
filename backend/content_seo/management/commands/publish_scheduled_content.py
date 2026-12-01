"""
Idempotent scheduled publication (metadata + command only — no production cron).

Production timer install is ops/owner gated (see MYSALOON_CONTENT_STUDIO_SCHEDULER_ADR.md).
"""
from __future__ import annotations

import logging

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from content_seo.models import SeoArticle
from rest_framework.exceptions import ValidationError

from content_seo.services.article_service import PublicationValidationError, publish_article

logger = logging.getLogger(__name__)


@transaction.atomic
def _publish_one(article: SeoArticle) -> str:
    locked = (
        SeoArticle.objects.select_for_update()
        .filter(pk=article.pk, workflow_status=SeoArticle.WorkflowStatus.SCHEDULED)
        .first()
    )
    if not locked:
        return "skipped"
    when = locked.scheduled_publish_at
    if not when or when > timezone.now():
        return "not_due"
    if locked.workflow_status != SeoArticle.WorkflowStatus.SCHEDULED:
        return "skipped"
    if not locked.approved_at:
        logger.warning("Scheduled publish blocked (missing approved_at) %s", locked.id)
        return "not_approved"
    if locked.status == SeoArticle.Status.PUBLISHED:
        return "already_published"
    try:
        publish_article(locked)
    except (PublicationValidationError, ValidationError) as exc:
        logger.warning("Scheduled publish validation failed %s: %s", locked.id, exc)
        return "validation_failed"
    locked.refresh_from_db()
    locked.scheduled_publish_at = None
    locked.save(update_fields=["scheduled_publish_at", "updated_at"])
    return "published"


class Command(BaseCommand):
    help = "Publish due scheduled articles (approved workflow, transactional locking)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="List due rows without publishing.",
        )

    def handle(self, *args, **options):
        dry = options["dry_run"]
        due = (
            SeoArticle.objects.filter(
                workflow_status=SeoArticle.WorkflowStatus.SCHEDULED,
                scheduled_publish_at__isnull=False,
                scheduled_publish_at__lte=timezone.now(),
            )
            .exclude(status=SeoArticle.Status.PUBLISHED)
            .order_by("scheduled_publish_at")
        )
        counts = {"published": 0, "validation_failed": 0, "skipped": 0, "not_due": 0}
        for row in due:
            if dry:
                self.stdout.write(f"[dry-run] due: {row.id} {row.slug}:{row.locale}")
                continue
            result = _publish_one(row)
            counts[result] = counts.get(result, 0) + 1
            self.stdout.write(f"{row.slug}:{row.locale} → {result}")
        if dry:
            self.stdout.write(self.style.WARNING("Dry run only — scheduler inactive until ops enables timer."))
        else:
            self.stdout.write(self.style.SUCCESS(str(counts)))