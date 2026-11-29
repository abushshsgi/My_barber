"""Authorized read-only production/catalog inventory (SELECT aggregates only)."""

from __future__ import annotations

import json
import os
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from hair_advisor.services.catalog_inventory import compute_catalog_inventory


def _db_engine_name() -> str:
    return str(settings.DATABASES.get("default", {}).get("ENGINE", ""))


def _is_production_like() -> bool:
    engine = _db_engine_name()
    if "sqlite" in engine:
        return False
    name = str(settings.DATABASES.get("default", {}).get("NAME", ""))
    if name in (":memory:", "") or str(name).endswith(".sqlite3"):
        return False
    return True


class Command(BaseCommand):
    help = (
        "Emit read-only CareProduct / HairProduct quality metrics as JSON. "
        "Production: set CATALOG_INVENTORY_ALLOW_PROD=1 (no writes performed)."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--json-out",
            default="",
            help="Optional file path for JSON output.",
        )
        parser.add_argument(
            "--pretty",
            action="store_true",
            help="Human-readable JSON to stdout.",
        )

    def handle(self, *args, **options):
        if _is_production_like() and os.environ.get("CATALOG_INVENTORY_ALLOW_PROD") != "1":
            raise CommandError(
                "Refusing production-like DATABASE without CATALOG_INVENTORY_ALLOW_PROD=1 "
                "(read-only command; still requires explicit owner authorization)."
            )

        payload = compute_catalog_inventory()
        payload["database"] = {
            "engine": _db_engine_name(),
            "read_only": True,
            "production_like": _is_production_like(),
        }

        indent = 2 if options["pretty"] else None
        text = json.dumps(payload, indent=indent, default=str)
        self.stdout.write(text)

        out = (options.get("json_out") or "").strip()
        if out:
            path = Path(out)
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text + ("\n" if not text.endswith("\n") else ""), encoding="utf-8")
            self.stdout.write(self.style.SUCCESS(f"Wrote {path}"))