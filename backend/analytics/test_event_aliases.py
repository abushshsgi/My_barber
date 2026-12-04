from django.test import TestCase
from django.utils import timezone

from analytics.event_aliases import normalize_client_event_name
from analytics.ingest import ingest_client_events


class EventAliasTests(TestCase):
    def test_normalize_aliases(self):
        self.assertEqual(normalize_client_event_name("sign_up"), "registration_completed")
        self.assertEqual(normalize_client_event_name("tryon_started"), "ai_generation_requested")

    def test_ingest_accepts_ga4_alias(self):
        body = {
            "visitor_id": "visitor_alias_test1",
            "session_id": "session_alias_test1",
            "events": [
                {
                    "event_id": "evt-alias-tryon-001",
                    "name": "tryon_started",
                    "version": 1,
                    "page": "/explore",
                    "properties": {"style_id": "fade"},
                    "occurred_at": timezone.now().isoformat(),
                }
            ],
        }
        status, payload = ingest_client_events(body)
        self.assertEqual(status, 200)
        self.assertEqual(payload.get("accepted"), 1)
        from analytics.models import AnalyticsEvent

        evt = AnalyticsEvent.objects.get(client_event_id="evt-alias-tryon-001")
        self.assertEqual(evt.name, "ai_generation_requested")