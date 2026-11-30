from django.test import SimpleTestCase

from product_guides.inventory_guides import all_seed_specs, build_inventory_guide_specs


class InventorySeedTests(SimpleTestCase):
    def test_inventory_produces_many_guides(self):
        inv = build_inventory_guide_specs()
        self.assertGreater(len(inv), 200)
        merged = all_seed_specs()
        self.assertGreater(len(merged), len(inv))

    def test_stable_ids_unique_in_inventory(self):
        ids = [g["stable_id"] for g in build_inventory_guide_specs()]
        self.assertEqual(len(ids), len(set(ids)))

    def test_interactive_targets_for_key_flows(self):
        inv = build_inventory_guide_specs()
        by_route = {(" ".join(g["route_patterns"])): g for g in inv}
        try_on = next(g for r, g in by_route.items() if "try-on" in r)
        targets = {s.get("target_id") for s in try_on["steps"]}
        self.assertIn("morf.try-on.upload", targets)
        scanner = next(g for r, g in by_route.items() if "care/ingredient" in r and "result" not in r)
        self.assertIn("scanner.camera", {s.get("target_id") for s in scanner["steps"]})