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