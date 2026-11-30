"""Ensure women persona reference + 12 style webp files exist under apps/user/public."""

from __future__ import annotations

import shutil
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand

from ai.hairstyle_seed_women import WOMEN_HAIRSTYLE_SEED

PERSONAS = ("leyla", "sofia", "mila")


class Command(BaseCommand):
    help = "Copy template webp assets for women explore personas (12 styles each)."

    def handle(self, *args, **options):
        public_root = Path(settings.BASE_DIR).parent / "apps" / "user" / "public"
        men_ref = public_root / "hairstyles" / "men" / "personas" / "irland" / "reference.webp"
        men_tpl = public_root / "hairstyles" / "men" / "personas" / "irland" / "crew-cut.webp"
        if not men_ref.is_file() or not men_tpl.is_file():
            self.stderr.write("Men template assets missing; cannot seed women assets.")
            return
        created = 0
        for persona in PERSONAS:
            dest_dir = public_root / "hairstyles" / "women" / "personas" / persona
            dest_dir.mkdir(parents=True, exist_ok=True)
            ref_dest = dest_dir / "reference.webp"
            if not ref_dest.is_file():
                shutil.copy2(men_ref, ref_dest)
                created += 1
            for row in WOMEN_HAIRSTYLE_SEED:
                slug = row["slug"]
                style_dest = dest_dir / f"{slug}.webp"
                if not style_dest.is_file():
                    shutil.copy2(men_tpl, style_dest)
                    created += 1
        self.stdout.write(self.style.SUCCESS(f"Women explore assets ensured ({created} files created)"))