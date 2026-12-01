from django.test import SimpleTestCase

from hair_advisor.evaluation.real_image_runner import load_real_image_manifest


class RealImageEvalFrameworkTests(SimpleTestCase):
    def test_framework_reports_blocker_without_approved_images(self):
        report = load_real_image_manifest()
        self.assertFalse(report["ok"])
        self.assertIsNotNone(report["blocker"])
        self.assertEqual(report["dataset_kind"], "real_image_held_out")
        self.assertFalse(report["synthetic_labeled"])