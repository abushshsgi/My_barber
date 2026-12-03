from django.test import TestCase, override_settings

from content_seo.services.google_integrations import integration_snapshot, sync_ga4, sync_search_console


class GoogleIntegrationsTests(TestCase):
    @override_settings(GOOGLE_GSC_PROPERTY_URL="", GOOGLE_GA4_PROPERTY_ID="")
    def test_disconnected_without_credentials(self):
        snap = integration_snapshot()
        self.assertEqual(snap["gsc"]["state"], "disconnected")
        self.assertEqual(snap["ga4"]["state"], "disconnected")
        self.assertFalse(sync_search_console()["synced"])
        self.assertFalse(sync_ga4()["synced"])

    def test_overview_includes_article_performance_and_sync_runs(self):
        from content_seo.services.google_integrations import analytics_overview

        data = analytics_overview()
        self.assertIn("article_performance", data)
        self.assertIn("first_party", data)
        self.assertIn("sync_runs", data)
        self.assertEqual(data["gsc_recent"], data["gsc_metrics"])