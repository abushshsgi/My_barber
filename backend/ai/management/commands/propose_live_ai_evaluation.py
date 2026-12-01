"""Print live Runware/Gemini evaluation proposal — does not call paid APIs."""

from __future__ import annotations

import json

from django.conf import settings
from django.core.management.base import BaseCommand

from ai.services.runware_tryon import PRUNA_TRYON_MODEL, resolved_tryon_model


class Command(BaseCommand):
    help = "Phase 4/5: proposed live evaluation batch (approval required before execution)."

    def add_arguments(self, parser):
        parser.add_argument("--tryon-samples", type=int, default=20)
        parser.add_argument("--gemini-chat-samples", type=int, default=20)
        parser.add_argument("--gemini-scanner-samples", type=int, default=30)
        parser.add_argument("--creative-samples", type=int, default=10)

    def handle(self, *args, **options):
        tryon_n = max(0, int(options["tryon_samples"]))
        chat_n = max(0, int(options["gemini_chat_samples"]))
        scan_n = max(0, int(options["gemini_scanner_samples"]))
        creative_n = max(0, int(options["creative_samples"]))
        tryon_model = resolved_tryon_model() or PRUNA_TRYON_MODEL
        chat_model = getattr(settings, "GEMINI_CHAT_MODEL", "gemini-2.5-flash-lite")
        explain_model = getattr(settings, "CONTENT_AI_MODEL", getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash"))
        per_tryon = float(getattr(settings, "RUNWARE_TRYON_MAX_COST_USD", "0.012") or 0.012)
        max_qc_retries = int(getattr(settings, "TRYON_MAX_PAID_QC_RETRIES", 1) or 1)
        per_tryon_worst = per_tryon * (1 + max_qc_retries)
        per_chat = 0.0008
        per_scan = 0.003
        per_creative = 0.012
        proposal = {
            "approval_required": True,
            "paid_execution": False,
            "criteria": {
                "tryon": [
                    "identity IoU stable vs baseline",
                    "hair_band_change_ratio > 0.05",
                    "no aspect crop regression",
                ],
                "gemini_chat": [
                    "no fabricated booking or catalog IDs",
                    "UZ/RU/EN language match",
                ],
                "scanner_explain": [
                    "structured schema valid",
                    "no ingredient inference when OCR empty",
                ],
                "creative_studio": [
                    "asset matches brief",
                    "no embedded PII",
                    "brand-safe palette",
                ],
            },
            "runware": {
                "model": tryon_model,
                "sample_count": tryon_n,
                "estimated_cost_usd_per_call": per_tryon,
                "max_qc_retries": max_qc_retries,
                "estimated_cost_usd_per_call_worst_case": per_tryon_worst,
                "estimated_total_usd": round(tryon_n * per_tryon_worst, 4),
            },
            "gemini": {
                "chat_model": chat_model,
                "chat_samples": chat_n,
                "estimated_cost_usd_per_chat": per_chat,
                "estimated_chat_total_usd": round(chat_n * per_chat, 4),
                "scanner_explain_model": explain_model,
                "scanner_samples": scan_n,
                "estimated_cost_usd_per_scan": per_scan,
                "estimated_scan_total_usd": round(scan_n * per_scan, 4),
            },
            "creative_runware": {
                "sample_count": creative_n,
                "estimated_cost_usd_per_image": per_creative,
                "estimated_total_usd": round(creative_n * per_creative, 4),
            },
            "estimated_grand_total_usd": round(
                tryon_n * per_tryon_worst + chat_n * per_chat + scan_n * per_scan + creative_n * per_creative,
                4,
            ),
            "next_step": "Owner approves counts/cost, then run isolated live scripts outside CI.",
        }
        self.stdout.write(json.dumps(proposal, indent=2, ensure_ascii=False))