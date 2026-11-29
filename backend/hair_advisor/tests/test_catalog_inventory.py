from django.test import TestCase

from ai.models import CareProduct
from hair_advisor.services.catalog_inventory import compute_catalog_inventory


class CatalogInventoryTests(TestCase):
    def test_metrics_read_only_counts(self):
        CareProduct.objects.create(
            name="V",
            brand="B",
            slug="inv-verified",
            barcode="5901234123464",
            ingredients=["Aqua"],
            is_published=True,
            is_verified=True,
        )
        CareProduct.objects.create(
            name="D",
            brand="B",
            slug="inv-draft",
            is_published=True,
            is_verified=False,
        )
        report = compute_catalog_inventory()
        self.assertEqual(report["care_product"]["verified_published"], 1)
        self.assertEqual(report["care_product"]["unverified_published"], 1)
        self.assertEqual(report["care_product"]["verified_published_with_barcode"], 1)