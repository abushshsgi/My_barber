import os
from unittest.mock import patch

from django.test import SimpleTestCase, override_settings

from content_seo.services.content_ai.mock_policy import mock_only_blocks_live_provider, synthetic_fixture_allowed
from content_seo.services.content_ai.provider import content_ai_provider_status

_NO_TEST_HARNESS_ENV = {
    "MYSALOON_FORCE_SQLITE_TESTS": "",
    "MYSALOON_QA_ISOLATED": "",
}


class ContentAiMockPolicyTests(SimpleTestCase):
    @override_settings(CONTENT_AI_MOCK_ONLY=True, CONTENT_AI_FIXTURE_MODE=True, DEBUG=False)
    def test_fixture_mode_explicit_ci(self):
        self.assertTrue(synthetic_fixture_allowed())
        status = content_ai_provider_status()
        self.assertEqual(status["state"], "fixture")
        self.assertTrue(status["is_synthetic"])

    @override_settings(CONTENT_AI_MOCK_ONLY=True, CONTENT_AI_FIXTURE_MODE=False, DEBUG=False, GEMINI_API_KEY="")
    @patch.dict(os.environ, _NO_TEST_HARNESS_ENV, clear=False)
    def test_mock_only_production_unavailable_not_fixture(self):
        self.assertFalse(synthetic_fixture_allowed())
        self.assertTrue(mock_only_blocks_live_provider())
        status = content_ai_provider_status()
        self.assertEqual(status["state"], "unavailable")
        self.assertEqual(status["reason"], "content_ai_mock_only")
        self.assertFalse(status["is_synthetic"])

    @override_settings(CONTENT_AI_MOCK_ONLY=False, CONTENT_AI_FIXTURE_MODE=False, DEBUG=False, GEMINI_API_KEY="key")
    def test_live_ready_when_mock_off_and_key(self):
        status = content_ai_provider_status()
        self.assertEqual(status["state"], "ready")
        self.assertFalse(status["is_synthetic"])
        self.assertTrue(status["gemini_api_key_configured"])