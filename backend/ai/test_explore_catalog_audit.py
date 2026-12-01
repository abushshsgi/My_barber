from django.test import SimpleTestCase

from ai.explore_catalog_audit import audit_explore_catalog


class ExploreCatalogAuditTests(SimpleTestCase):
    def test_all_62_styles_pass_core_audit(self):
        report = audit_explore_catalog(check_assets=False)
        self.assertEqual(report["total_styles"], 62)
        errors = [i for i in report["issues"] if i.get("severity") == "error"]
        self.assertEqual(errors, [], msg=errors)
        self.assertTrue(report["ok"])