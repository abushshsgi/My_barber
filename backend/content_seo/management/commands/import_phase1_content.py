"""Idempotent Phase 1 guide import — drafts only; never overwrites published rows."""

from __future__ import annotations

from django.core.management.base import BaseCommand
from django.db import transaction

from content_seo.models import SeoArticle
from content_seo.phase1_articles import PHASE1, editorial


class Command(BaseCommand):
    help = (
        "Create missing Phase 1 article translations as draft. "
        "Skips published rows and existing drafts. Use --dry-run to preview."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Report planned changes without writing to the database.",
        )

    def handle(self, *args, **options):
        dry_run: bool = options["dry_run"]
        planned_create = 0
        skipped_published = 0
        skipped_exists = 0

        def _run():
            nonlocal planned_create, skipped_published, skipped_exists
            for row in PHASE1:
                slug = row["slug"]
                locale = row["locale"]
                existing = SeoArticle.objects.filter(slug=slug, locale=locale).first()
                if existing:
                    if existing.status == SeoArticle.Status.PUBLISHED:
                        skipped_published += 1
                        continue
                    skipped_exists += 1
                    continue
                author, reviewer = editorial(locale)
                planned_create += 1
                if dry_run:
                    continue
                SeoArticle.objects.create(
                    slug=slug,
                    locale=locale,
                    category=row["category"],
                    title=row["title"],
                    seo_title=row["seo_title"],
                    meta_description=row["meta_description"],
                    excerpt=row["excerpt"],
                    content=row["content"].strip(),
                    cover_image_path=row["cover_image_path"],
                    cover_alt=row["cover_alt"],
                    cover_width=row["cover_width"],
                    cover_height=row["cover_height"],
                    author=author,
                    reviewed_by=reviewer,
                    sources=row["sources"],
                    related_style_ids=row["related_style_ids"],
                    related_slugs=row["related_slugs"],
                    related_morf_service=row["related_morf_service"],
                    conversion_cta_href=row["conversion_cta_href"],
                    conversion_cta_label=row["conversion_cta_label"],
                    conversion_event=row["conversion_event"],
                    status=SeoArticle.Status.DRAFT,
                    published_at=None,
                )

        if dry_run:
            _run()
        else:
            with transaction.atomic():
                _run()

        self.stdout.write(
            self.style.SUCCESS(
                f"Phase 1 import {'(dry-run) ' if dry_run else ''}complete: "
                f"create={planned_create}, skip_existing_draft={skipped_exists}, "
                f"skip_published={skipped_published}"
            )
        )