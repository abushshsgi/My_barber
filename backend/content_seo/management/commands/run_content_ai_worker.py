"""Redis navbat — Content AI worker."""

from __future__ import annotations

import logging
import time

from django.core.management.base import BaseCommand

from content_seo.services.content_ai.queue import (
    is_queue_enabled,
    mark_worker_heartbeat,
    process_next_content_ai_job,
    recover_stale_jobs,
)

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Content AI Redis navbatini tinglaydi va joblarni bajaradi."

    def add_arguments(self, parser):
        parser.add_argument("--poll-seconds", type=int, default=5)

    def handle(self, *args, **options):
        if not is_queue_enabled():
            self.stderr.write("REDIS_URL yo'q yoki CONTENT_AI_QUEUE_ENABLED=false — worker to'xtatildi.")
            return
        poll = max(1, int(options["poll_seconds"]))
        self.stdout.write(f"Content AI worker ishga tushdi (poll={poll}s)...")
        loops = 0
        while True:
            try:
                loops += 1
                if loops % 12 == 0:
                    n = recover_stale_jobs()
                    if n:
                        self.stdout.write(f"Stale jobs recovered: {n}")
                mark_worker_heartbeat()
                process_next_content_ai_job(block_seconds=poll)
            except KeyboardInterrupt:
                self.stdout.write("To'xtatildi.")
                return
            except Exception as exc:
                logger.exception("Content AI worker error: %s", exc)
                time.sleep(poll)