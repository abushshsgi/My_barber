"""Barcode resolver accuracy — separate from camera/OCR evaluation."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from unittest.mock import patch

from django.core.cache import cache
from django.core.management.base import BaseCommand, CommandError

from ai.models import CareProduct
from hair_advisor.services.scanner.product_resolver import resolve_product_by_barcode


def _load_manifest(path: Path) -> list[dict[str, Any]]:
    return json.loads(path.read_text(encoding="utf-8"))


def _seed_from_manifest(rows: list[dict[str, Any]]) -> None:
  """Create synthetic CareProduct rows declared in manifest (test DB only)."""
  seen_slugs: set[str] = set()
  for row in rows:
    seed = row.get("seed")
    if not isinstance(seed, dict):
      continue
    slug = str(seed.get("slug") or "")
    if not slug or slug in seen_slugs:
      continue
    seen_slugs.add(slug)
    if CareProduct.objects.filter(slug=slug).exists():
      continue
    CareProduct.objects.create(
      name=str(seed.get("name") or "Eval"),
      brand=str(seed.get("brand") or ""),
      slug=slug,
      barcode=str(seed.get("barcode") or "") or None,
      ingredients=list(seed.get("ingredients") or []),
      is_verified=bool(seed.get("is_verified", True)),
      is_published=bool(seed.get("is_published", True)),
    )


class Command(BaseCommand):
  help = (
    "Run resolver_eval_manifest.json — measures resolve_product_by_barcode only "
    "(no camera). Use MYSALOON_FORCE_SQLITE_TESTS=1 for isolated DB."
  )

  def add_arguments(self, parser):
    parser.add_argument(
      "--dataset",
      default="hair_advisor/evaluation/fixtures/resolver_eval_manifest.json",
    )
    parser.add_argument("--seed", action="store_true", help="Create manifest seed rows before run.")
    parser.add_argument(
      "--allow-live-external",
      action="store_true",
      help="Do not mock external providers for rows with mock_external=false.",
    )

  def handle(self, *args, **options):
    dataset_arg = options["dataset"]
    dataset_path = Path(dataset_arg)
    if not dataset_path.is_file():
      pkg_root = Path(__file__).resolve().parents[2]
      dataset_path = pkg_root / "evaluation" / "fixtures" / "resolver_eval_manifest.json"
    if not dataset_path.is_file():
      backend_root = Path(__file__).resolve().parents[3]
      dataset_path = backend_root / dataset_arg
    if not dataset_path.is_file():
      raise CommandError(f"Dataset not found: {options['dataset']}")

    rows = _load_manifest(dataset_path)
    if options["seed"]:
      _seed_from_manifest(rows)

    cache.clear()
    passed = 0
    failed = 0
    lines: list[str] = []

    for row in rows:
      cache.clear()
      sample_id = row.get("sample_id", "?")
      barcode = str(row.get("barcode") or "")
      mock_mode = row.get("mock_external")
      patches = []
      if mock_mode == "outage":
        patches.append(
          patch(
            "hair_advisor.services.scanner.product_providers.external.OpenBeautyFactsProvider.lookup",
            return_value=None,
          )
        )
        patches.append(
          patch(
            "hair_advisor.services.scanner.product_providers.external.UpcItemDbProvider.lookup",
            return_value=None,
          )
        )
      elif mock_mode == "conflicting_hint":
        from hair_advisor.services.scanner.product_providers.base import ProductLookupResult

        hint = ProductLookupResult(
          found=False,
          source="open_beauty_facts",
          tier="unverified",
          barcode=barcode,
          name="Wrong External Name",
          brand="Wrong Brand",
          external_hint={"source": "open_beauty_facts", "name": "Wrong External Name"},
        )
        patches.append(
          patch(
            "hair_advisor.services.scanner.product_providers.external.OpenBeautyFactsProvider.lookup",
            return_value=hint,
          )
        )
      elif mock_mode is False and not options["allow_live_external"]:
        patches.append(
          patch(
            "hair_advisor.services.scanner.product_providers.chain.default_providers",
            return_value=[],
          )
        )

      for p in patches:
        p.start()
      try:
        out = resolve_product_by_barcode(barcode)
      finally:
        for p in reversed(patches):
          p.stop()

      ok = True
      reasons: list[str] = []

      norm = out.get("normalized") or {}
      if row.get("expect_valid") is False:
        if norm.get("isValid") is not False and not out.get("error"):
          ok = False
          reasons.append("expected invalid barcode")
      elif row.get("expect_valid") is True:
        if not norm.get("isValid"):
          ok = False
          reasons.append("expected valid barcode")

      if row.get("expect_found") is not None:
        if bool(out.get("found")) != bool(row["expect_found"]):
          ok = False
          reasons.append(f"found expected {row['expect_found']} got {out.get('found')}")

      if row.get("expect_tier"):
        if (out.get("tier") or "") != row["expect_tier"]:
          ok = False
          reasons.append(f"tier expected {row['expect_tier']} got {out.get('tier')}")

      if row.get("expect_external_hint") is True:
        if not out.get("external_hint"):
          ok = False
          reasons.append("expected external_hint")
      elif row.get("expect_external_hint") is False:
        if out.get("external_hint"):
          ok = False
          reasons.append("unexpected external_hint")

      if ok:
        passed += 1
        lines.append(f"PASS {sample_id}")
      else:
        failed += 1
        lines.append(f"FAIL {sample_id}: {'; '.join(reasons)}")

    summary = {
      "dataset": str(dataset_path),
      "passed": passed,
      "failed": failed,
      "total": passed + failed,
    }
    self.stdout.write(json.dumps(summary, indent=2))
    for line in lines:
      if line.startswith("FAIL"):
        self.stdout.write(self.style.ERROR(line))
      else:
        self.stdout.write(self.style.SUCCESS(line))

    if failed:
      raise CommandError(f"Resolver evaluation failed: {failed} case(s)")