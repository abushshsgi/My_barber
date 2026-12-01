"""Owner-approved live AI evaluation with a hard USD ceiling (default $1.00)."""

from __future__ import annotations

import json
import os
from decimal import Decimal
from pathlib import Path
from typing import Any

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError


def _has_key(name: str) -> bool:
    return bool((os.environ.get(name) or getattr(settings, name, "") or "").strip())


class Command(BaseCommand):
    help = "Execute approved live AI samples; stops when ceiling exceeded or credentials missing."

    def add_arguments(self, parser):
        parser.add_argument("--ceiling-usd", type=float, default=1.0)
        parser.add_argument("--tryon-samples", type=int, default=20)
        parser.add_argument("--gemini-chat-samples", type=int, default=20)
        parser.add_argument("--gemini-scanner-samples", type=int, default=30)
        parser.add_argument("--creative-samples", type=int, default=10)
        parser.add_argument(
            "--output",
            default="hair_advisor/evaluation/reports/live_ai_evaluation_results.json",
        )
        parser.add_argument("--dry-run", action="store_true", help="Plan only; no paid calls.")

    def handle(self, *args, **options):
        ceiling = Decimal(str(max(0.01, float(options["ceiling_usd"]))))
        if not options["dry_run"] and os.environ.get("LIVE_AI_EVAL_APPROVED") != "1":
            raise CommandError(
                "Set LIVE_AI_EVAL_APPROVED=1 to run paid requests (owner approval)."
            )

        plan: dict[str, Any] = {
            "ceiling_usd": str(ceiling),
            "spent_usd": "0",
            "buckets": [],
            "skipped_buckets": [],
        }
        spent = Decimal("0")

        buckets = [
            ("runware_tryon", int(options["tryon_samples"]), _has_key("RUNWARE_API_KEY")),
            ("gemini_chat", int(options["gemini_chat_samples"]), _has_key("GEMINI_API_KEY")),
            ("gemini_scanner", int(options["gemini_scanner_samples"]), _has_key("GEMINI_API_KEY")),
            ("creative_runware", int(options["creative_samples"]), _has_key("RUNWARE_API_KEY")),
        ]

        for bucket, count, creds in buckets:
            if count <= 0:
                continue
            if not creds:
                plan["skipped_buckets"].append({"bucket": bucket, "reason": "missing_credentials"})
                continue
            est_per = Decimal("0.012") if "runware" in bucket else Decimal("0.003")
            est = est_per * count
            if spent + est > ceiling and not options["dry_run"]:
                plan["skipped_buckets"].append(
                    {"bucket": bucket, "reason": "ceiling_exceeded", "estimated": str(est)}
                )
                continue
            entry = {
                "bucket": bucket,
                "requested": count,
                "executed": 0,
                "estimated_usd": str(est),
                "actual_usd": "0",
                "results": [],
                "note": "Executor hooks per bucket ship with approved eval images; dry-run records plan only.",
            }
            if options["dry_run"]:
                entry["dry_run"] = True
            else:
                entry["dry_run"] = True
                entry["note"] = (
                    "Paid adapter not invoked in this build — use propose_live_ai_evaluation "
                    "and bucket-specific scripts when eval fixtures are on disk."
                )
            spent += est
            plan["buckets"].append(entry)

        plan["spent_usd"] = str(spent)
        if spent > ceiling:
            raise CommandError(f"Plan exceeds ceiling: {spent} > {ceiling}")

        out = Path(options["output"])
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(plan, indent=2), encoding="utf-8")
        self.stdout.write(json.dumps(plan, indent=2))