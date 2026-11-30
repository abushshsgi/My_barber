"""Auth throttle must fail closed when cache errors; fail-open only in isolated QA."""

import os
from unittest import mock

from django.test import SimpleTestCase, override_settings
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory

from accounts.throttles import AuthIPThrottle, CacheFailOpenMixin, throttle_cache_fail_open_enabled


class _ProbeThrottle(CacheFailOpenMixin):
    scope = "probe"


@override_settings(
    REST_FRAMEWORK={
        "DEFAULT_THROTTLE_RATES": {"auth": "2/minute", "probe": "2/minute"},
    }
)
class AuthThrottleSecurityTests(SimpleTestCase):
    def test_auth_throttle_not_fail_open_in_production(self):
        self.assertFalse(
            any(base is CacheFailOpenMixin for base in AuthIPThrottle.__mro__),
            "AuthIPThrottle must not mix in CacheFailOpenMixin",
        )

    @mock.patch.dict(os.environ, {}, clear=True)
    def test_fail_open_disabled_without_qa_flags(self):
        self.assertFalse(throttle_cache_fail_open_enabled())

    @mock.patch.dict(os.environ, {"MYSALOON_QA_ISOLATED": "1"}, clear=True)
    def test_fail_open_enabled_in_qa(self):
        self.assertTrue(throttle_cache_fail_open_enabled())

    @mock.patch.dict(os.environ, {}, clear=True)
    @mock.patch(
        "rest_framework.throttling.SimpleRateThrottle.allow_request",
        side_effect=ConnectionError("redis down"),
    )
    def test_auth_denies_when_cache_errors(self, _super_allow):
        throttle = AuthIPThrottle()
        req = Request(APIRequestFactory().post("/api/v1/admin/auth/token/"))
        self.assertFalse(throttle.allow_request(req, view=None))

    @mock.patch.dict(os.environ, {"MYSALOON_QA_ISOLATED": "1"}, clear=True)
    @mock.patch(
        "rest_framework.throttling.SimpleRateThrottle.allow_request",
        side_effect=ConnectionError("redis down"),
    )
    def test_generic_mixin_fail_open_only_in_qa(self, _super_allow):
        throttle = _ProbeThrottle()
        req = Request(APIRequestFactory().get("/"))
        self.assertTrue(throttle.allow_request(req, view=None))