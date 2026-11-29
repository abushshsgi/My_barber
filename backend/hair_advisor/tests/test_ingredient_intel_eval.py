from django.test import TestCase

from hair_advisor.evaluation.ingredient_intel.runner import run_evaluation
from hair_advisor.services.ingredient_import import sync_ingredients_from_facts


class IngredientIntelEvalTests(TestCase):
    def test_evaluation_runner_measured_counts(self):
        sync_ingredients_from_facts()
        report = run_evaluation()
        self.assertEqual(report["cases_total"], 5)
        self.assertEqual(report["cases_passed"], 5)
        self.assertEqual(report["cases_failed"], 0)