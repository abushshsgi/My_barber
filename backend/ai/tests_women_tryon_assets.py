from django.test import TestCase

from ai.explore_personas import has_persona_style_asset, list_explore_personas
from ai.hairstyle_seed_women import WOMEN_HAIRSTYLE_SEED


class WomenTryonAssetTests(TestCase):
    def test_women_personas_listed(self):
        personas = list_explore_personas("women")
        self.assertGreaterEqual(len(personas), 1)

    def test_each_style_has_persona_assets(self):
        for persona in ("leyla", "sofia", "mila"):
            missing = []
            for row in WOMEN_HAIRSTYLE_SEED:
                if not has_persona_style_asset(persona, row["slug"]):
                    missing.append(row["slug"])
            self.assertEqual(missing, [], msg=f"Missing {persona} assets: {missing}")