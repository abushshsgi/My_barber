"""CLI: audit 62 Explore hairstyles for generation config parity."""

from __future__ import annotations

import json

from django.core.management.base import BaseCommand

from ai.explore_catalog_audit import audit_explore_catalog


class Command(BaseCommand):
    help = "Audit Explore catalog (prompts, style locks, optional on-disk assets)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--check-assets",
            action="store_true",
            help="Also verify published Explore persona style assets exist.",
        )
        parser.add_argument("--json", action="store_true", help="Print full JSON report.")

    def handle(self, *args, **options):
        report = audit_explore_catalog(check_assets=bool(options.get("check_assets")))
        if options.get("json"):
            self.stdout.write(json.dumps(report, indent=2, ensure_ascii=False))
            return
        self.stdout.write(
            f"Explore catalog audit: total={report['total_styles']} "
            f"errors={report['error_count']} warns={report['warn_count']} ok={report['ok']}"
        )
        for item in report.get("issues") or []:
            if item.get("severity") == "error":
                self.stdout.write(self.style.ERROR(f"  ERROR {item}"))
            else:
                self.stdout.write(self.style.WARNING(f"  WARN  {item}"))
        if not report["ok"]:
            raise SystemExit(1)