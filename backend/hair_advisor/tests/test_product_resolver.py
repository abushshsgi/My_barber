"""Staged barcode resolver — verified catalog, hints, outages."""

from __future__ import annotations

from unittest.mock import patch

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase

from ai.models import CareProduct
from hair_advisor.services.scanner.product_providers.base import ProductLookupResult
from hair_advisor.services.scanner.product_resolver import resolve_product_by_barcode


class ProductResolverTests(TestCase):
    def setUp(self):
        cache.clear()

    def test_malformed_barcode_rejected(self):
        out = resolve_product_by_barcode("123")
        self.assertFalse(out.get("found"))
        self.assertEqual(out.get("error"), "invalid_barcode")

    def test_unverified_published_not_found(self):
        CareProduct.objects.create(
            name="Draft",
            brand="X",
            slug="resolver-draft",
            barcode="5901234123471",
            is_published=True,
            is_verified=False,
        )
        with patch(
            "hair_advisor.services.scanner.product_providers.external.OpenBeautyFactsProvider.lookup",
            return_value=None,
        ), patch(
            "hair_advisor.services.scanner.product_providers.external.UpcItemDbProvider.lookup",
            return_value=None,
        ):
            out = resolve_product_by_barcode("5901234123471")
        self.assertFalse(out.get("found"))
        self.assertEqual(out.get("tier"), "unknown")

    def test_verified_barcode_found(self):
        CareProduct.objects.create(
            name="Verified Wash",
            brand="Y",
            slug="resolver-verified",
            barcode="5901234123464",
            ingredients=["Aqua", "Sodium Laureth Sulfate"],
            is_published=True,
            is_verified=True,
        )
        with patch(
            "hair_advisor.services.scanner.product_providers.external.OpenBeautyFactsProvider.lookup",
            return_value=None,
        ), patch(
            "hair_advisor.services.scanner.product_providers.external.UpcItemDbProvider.lookup",
            return_value=None,
        ):
            out = resolve_product_by_barcode("5901234123464")
        self.assertTrue(out.get("found"))
        self.assertEqual(out.get("tier"), "verified")

    @patch("hair_advisor.services.scanner.product_providers.external.OpenBeautyFactsProvider.lookup")
    @patch("hair_advisor.services.scanner.product_providers.external.UpcItemDbProvider.lookup")
    def test_provider_outage_unknown_without_hint(self, mock_upc, mock_obf):
        mock_obf.return_value = None
        mock_upc.return_value = None
        out = resolve_product_by_barcode("5901234123457")
        self.assertFalse(out.get("found"))
        self.assertEqual(out.get("tier"), "unknown")
        self.assertFalse(out.get("external_hint"))

    @patch("hair_advisor.services.scanner.product_providers.external.OpenBeautyFactsProvider.lookup")
    def test_verified_wins_over_external_hint(self, mock_obf):
        CareProduct.objects.create(
            name="On File",
            brand="Local",
            slug="resolver-on-file",
            barcode="5901234123464",
            ingredients=["Aqua", "Glycerin"],
            is_published=True,
            is_verified=True,
        )
        mock_obf.return_value = ProductLookupResult(
            found=False,
            source="open_beauty_facts",
            tier="unverified",
            barcode="5901234123464",
            name="External Only",
            brand="Remote",
            external_hint={"name": "External Only"},
        )
        out = resolve_product_by_barcode("5901234123464")
        self.assertTrue(out.get("found"))
        self.assertEqual(out.get("tier"), "verified")
        self.assertNotIn("External Only", str(out.get("name") or ""))

    def test_resolver_eval_manifest_runner(self):
        call_command("evaluate_resolver", "--seed", verbosity=0)