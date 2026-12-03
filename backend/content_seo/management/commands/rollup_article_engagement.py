from django.core.management.base import BaseCommand

from content_seo.services.article_analytics import rollup_engagement_for_day


class Command(BaseCommand):
    help = "Roll up bookmarks and feedback into SeoArticleDailyAggregate for today (or --date)."

    def add_arguments(self, parser):
        parser.add_argument("--date", type=str, default="")

    def handle(self, *args, **options):
        from datetime import date

        raw = (options.get("date") or "").strip()
        metric_date = date.fromisoformat(raw) if raw else None
        count = rollup_engagement_for_day(metric_date)
        self.stdout.write(self.style.SUCCESS(f"Updated {count} article aggregates."))