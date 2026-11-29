from __future__ import annotations

import json

from django.core.management.base import BaseCommand

from hair_advisor.evaluation.ingredient_intel.runner import run_evaluation


class Command(BaseCommand):
    help = "Run Hair Advisor ingredient intelligence evaluation dataset (no live AI)."

    def handle(self, *args, **options):
        report = run_evaluation()
        self.stdout.write(json.dumps(report, ensure_ascii=False, indent=2))