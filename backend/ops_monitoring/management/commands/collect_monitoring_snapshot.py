from django.core.management.base import BaseCommand

from ops_monitoring.collector import persist_snapshot_and_alerts


class Command(BaseCommand):
    help = "Collect VPS/service metrics and update deduped monitoring alerts."

    def handle(self, *args, **options):
        result = persist_snapshot_and_alerts()
        self.stdout.write(self.style.SUCCESS(str(result)))