from django.test import TestCase

from hair_advisor.models import UnknownIngredientOccurrence
from hair_advisor.services.ingredient_engine import normalize_ingredient_list
from hair_advisor.services.ingredient_resolution import (
    analysis_input_fingerprint,
    resolve_ingredient_list,
)


class IngredientResolutionTests(TestCase):
    def test_unknown_token_tracked(self):
        tokens = normalize_ingredient_list("Aqua, ZzzSyntheticMarker-999, Glycerin")
        resolution = resolve_ingredient_list(tokens)
        self.assertIn("ZzzSyntheticMarker-999", resolution["unknown"])
        self.assertEqual(
            UnknownIngredientOccurrence.objects.filter(raw_token="ZzzSyntheticMarker-999").count(),
            1,
        )

    def test_fingerprint_stable(self):
        fp1 = analysis_input_fingerprint(
            ["Aqua", "Glycerin"],
            care_product_id=1,
            hair_product_id=None,
            profile_id=9,
        )
        fp2 = analysis_input_fingerprint(
            ["Aqua", "Glycerin"],
            care_product_id=1,
            hair_product_id=None,
            profile_id=9,
        )
        self.assertEqual(fp1, fp2)
        fp3 = analysis_input_fingerprint(
            ["Glycerin", "Aqua"],
            care_product_id=1,
            hair_product_id=None,
            profile_id=9,
        )
        self.assertEqual(fp1, fp3)