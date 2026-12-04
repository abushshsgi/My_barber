from django.test import TestCase

from ops_monitoring.collector import collect_metrics, evaluate_alerts


class MonitoringCollectorTests(TestCase):
    def test_collect_metrics_shape(self):
        metrics = collect_metrics()
        self.assertIn("redis", metrics)
        self.assertIn("collected_at", metrics)

    def test_evaluate_alerts_disk(self):
        alerts = evaluate_alerts({"disk_used_pct": 95, "redis": {"ok": True}})
        self.assertTrue(any(a["dedupe_key"] == "disk_usage" for a in alerts))