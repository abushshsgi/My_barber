import copy
import json
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from django.conf import settings as django_settings
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.otp_dev_provider import (
    OTP_DEV_USER_AGENT,
    _request_json,
    is_otp_dev_configured,
    send_otp_dev_verification,
    uses_otp_dev,
    verify_otp_dev,
)
from accounts.otp_delivery import is_phone_otp_delivery_configured, send_phone_login_otp
from accounts.phone_auth import get_otp_dev_message_id, otp_dev_session_active, store_otp_dev_session

_TEST_THROTTLE_RATES = {
    **django_settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
    "auth": "10000/minute",
    "phone_send": "10000/minute",
    "phone_send_per_number": "10000/minute",
    "phone_verify": "10000/minute",
    "phone_verify_per_number": "10000/minute",
    "phone_check": "10000/minute",
    "anon": "10000/minute",
    "user": "10000/minute",
}

# OTP.dev hujjatidagi namuna javoblar (https://otp.dev/en/docs/sms-otp/ , verifying-otp/)
SAMPLE_POST_VERIFICATION_RESPONSE = {
    "account_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "message_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "phone": "998901234567",
    "create_date": "2025-08-18T06:28:58.962Z",
    "expire_date": "2025-08-18T08:28:58.962Z",
}

SAMPLE_GET_VERIFICATION_SUCCESS = {
    "data": [
        {
            "account_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
            "message_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
            "phone": "998901234567",
            "create_date": "2025-08-18T00:00:00.000Z",
            "expire_date": (datetime.now(timezone.utc) + timedelta(hours=2)).strftime(
                "%Y-%m-%dT%H:%M:%S.000Z"
            ),
        }
    ],
    "pagination": {"number": 1, "size": 1, "total": 1},
}

SAMPLE_GET_VERIFICATION_EMPTY = {
    "data": [],
    "pagination": {"number": 1, "size": 0, "total": 0},
}

_OTP_DEV_ENV = {
    "AUTH_SMS_ENABLED": "true",
    "OTP_PROVIDER": "otp_dev",
    "OTP_DEV_ENABLED": "true",
    "OTP_DEV_API_KEY": "test-key",
    "OTP_DEV_SENDER": "MySaloon",
    "OTP_DEV_TEMPLATE_ID": "tmpl-uuid",
}


@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "otp-dev-unit-tests",
        }
    },
)
class OtpDevProviderUnitTests(TestCase):
    def setUp(self):
        cache.clear()

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    def test_uses_otp_dev_when_enabled_and_configured(self):
        self.assertTrue(is_otp_dev_configured())
        self.assertTrue(uses_otp_dev())

    @patch.dict(
        "os.environ",
        {**_OTP_DEV_ENV, "OTP_DEV_ENABLED": "false"},
        clear=False,
    )
    def test_uses_otp_dev_false_when_disabled(self):
        self.assertFalse(uses_otp_dev())

    @staticmethod
    def _headers_dict(req) -> dict[str, str]:
        return {name.lower(): value for name, value in req.header_items()}

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider.urllib.request.urlopen")
    def test_request_json_post_sends_user_agent(self, mock_urlopen):
        response = mock_urlopen.return_value.__enter__.return_value
        response.read.return_value = b'{"ok": true}'
        _request_json("POST", "/verifications", body={"data": {"channel": "sms"}})
        req = mock_urlopen.call_args[0][0]
        self.assertEqual(self._headers_dict(req).get("user-agent"), OTP_DEV_USER_AGENT)
        self.assertEqual(self._headers_dict(req).get("x-otp-key"), "test-key")

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider.urllib.request.urlopen")
    def test_request_json_get_sends_user_agent(self, mock_urlopen):
        response = mock_urlopen.return_value.__enter__.return_value
        response.read.return_value = b'{"data": []}'
        _request_json("GET", "/verifications", query={"phone": "998901234567", "code": "123456"})
        req = mock_urlopen.call_args[0][0]
        self.assertEqual(self._headers_dict(req).get("user-agent"), OTP_DEV_USER_AGENT)

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider.urllib.request.urlopen")
    def test_send_verification_http_request_sends_user_agent(self, mock_urlopen):
        response = mock_urlopen.return_value.__enter__.return_value
        response.read.return_value = json.dumps(SAMPLE_POST_VERIFICATION_RESPONSE).encode()
        send_otp_dev_verification("+998901234567")
        req = mock_urlopen.call_args[0][0]
        self.assertEqual(self._headers_dict(req).get("user-agent"), OTP_DEV_USER_AGENT)
        self.assertEqual(req.get_method(), "POST")

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider.urllib.request.urlopen")
    def test_verify_otp_http_request_sends_user_agent(self, mock_urlopen):
        response = mock_urlopen.return_value.__enter__.return_value
        response.read.return_value = json.dumps(SAMPLE_GET_VERIFICATION_SUCCESS).encode()
        phone = "+998901234567"
        store_otp_dev_session(phone, SAMPLE_POST_VERIFICATION_RESPONSE["message_id"])
        verify_otp_dev(phone, "123456")
        req = mock_urlopen.call_args[0][0]
        self.assertEqual(self._headers_dict(req).get("user-agent"), OTP_DEV_USER_AGENT)
        self.assertEqual(req.get_method(), "GET")

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider._request_json")
    def test_send_parses_official_post_response(self, mock_request):
        mock_request.return_value = copy.deepcopy(SAMPLE_POST_VERIFICATION_RESPONSE)
        phone = "+998901234567"
        msg_id = send_otp_dev_verification(phone)
        self.assertEqual(msg_id, SAMPLE_POST_VERIFICATION_RESPONSE["message_id"])
        self.assertEqual(get_otp_dev_message_id(phone), SAMPLE_POST_VERIFICATION_RESPONSE["message_id"])
        mock_request.assert_called_once()
        self.assertEqual(mock_request.call_args[0][0], "POST")
        body = mock_request.call_args[1].get("body") or {}
        self.assertEqual(body.get("data", {}).get("channel"), "sms")
        self.assertEqual(body.get("data", {}).get("phone"), "998901234567")
        self.assertEqual(body.get("data", {}).get("code_length"), 6)

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider._request_json")
    def test_send_parses_nested_data_wrapper(self, mock_request):
        mock_request.return_value = {"data": copy.deepcopy(SAMPLE_POST_VERIFICATION_RESPONSE)}
        msg_id = send_otp_dev_verification("+998901234567")
        self.assertEqual(msg_id, SAMPLE_POST_VERIFICATION_RESPONSE["message_id"])

    @patch.dict("os.environ", {**_OTP_DEV_ENV, "OTP_DEV_CODE_LENGTH": "4"}, clear=False)
    @patch("accounts.otp_dev_provider._request_json")
    def test_send_respects_code_length_env(self, mock_request):
        mock_request.return_value = copy.deepcopy(SAMPLE_POST_VERIFICATION_RESPONSE)
        send_otp_dev_verification("+998901234567")
        body = mock_request.call_args[1]["body"]
        self.assertEqual(body["data"]["code_length"], 4)

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider._request_json")
    def test_verify_requires_matching_message_id(self, mock_request):
        phone = "+998901234567"
        store_otp_dev_session(phone, SAMPLE_POST_VERIFICATION_RESPONSE["message_id"])
        payload = copy.deepcopy(SAMPLE_GET_VERIFICATION_SUCCESS)
        payload["data"][0]["message_id"] = "msg-other"
        mock_request.return_value = payload
        ok, err = verify_otp_dev(phone, "123456")
        self.assertFalse(ok)
        self.assertEqual(err, "Noto'g'ri kod.")
        self.assertTrue(otp_dev_session_active(phone))

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider._request_json")
    def test_verify_success_clears_session(self, mock_request):
        phone = "+998901234567"
        store_otp_dev_session(phone, SAMPLE_POST_VERIFICATION_RESPONSE["message_id"])
        mock_request.return_value = copy.deepcopy(SAMPLE_GET_VERIFICATION_SUCCESS)
        ok, err = verify_otp_dev(phone, "654321")
        self.assertTrue(ok)
        self.assertIsNone(err)
        self.assertFalse(otp_dev_session_active(phone))

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider._request_json")
    def test_verify_empty_data_is_invalid(self, mock_request):
        phone = "+998901234567"
        store_otp_dev_session(phone, SAMPLE_POST_VERIFICATION_RESPONSE["message_id"])
        mock_request.return_value = copy.deepcopy(SAMPLE_GET_VERIFICATION_EMPTY)
        ok, err = verify_otp_dev(phone, "000000")
        self.assertFalse(ok)
        self.assertEqual(err, "Noto'g'ri kod.")

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider._request_json")
    def test_verify_rejects_expired_record_even_if_api_returns_data(self, mock_request):
        phone = "+998901234567"
        store_otp_dev_session(phone, SAMPLE_POST_VERIFICATION_RESPONSE["message_id"])
        expired = copy.deepcopy(SAMPLE_GET_VERIFICATION_SUCCESS)
        expired["data"][0]["expire_date"] = "2020-01-01T00:00:00.000Z"
        mock_request.return_value = expired
        ok, err = verify_otp_dev(phone, "123456")
        self.assertFalse(ok)
        self.assertIn("muddati tugagan", err or "")

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider._request_json")
    def test_verify_provider_error_does_not_authenticate(self, mock_request):
        from accounts.otp_dev_provider import OtpDevDeliveryError

        phone = "+998901234567"
        store_otp_dev_session(phone, SAMPLE_POST_VERIFICATION_RESPONSE["message_id"])
        mock_request.side_effect = OtpDevDeliveryError("timeout")
        ok, err = verify_otp_dev(phone, "123456")
        self.assertFalse(ok)
        self.assertIn("vaqtincha", err or "")
        self.assertTrue(otp_dev_session_active(phone))


@override_settings(
    DEBUG=True,
    SECURE_SSL_REDIRECT=False,
    OTP_EXPOSE_CODE=True,
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "otp-dev-api-tests",
        }
    },
    REST_FRAMEWORK={
        **django_settings.REST_FRAMEWORK,
        "DEFAULT_THROTTLE_RATES": _TEST_THROTTLE_RATES,
    },
)
class OtpDevApiFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        cache.clear()

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider._request_json")
    def test_send_code_does_not_generate_local_otp(self, mock_request):
        mock_request.return_value = {
            "message_id": "mid-99",
            "phone": "998901990011",
        }
        res = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "901990011"},
            format="json",
        )
        self.assertEqual(res.status_code, 200, res.content)
        body = res.json()
        self.assertEqual(body["delivery"], "sms")
        self.assertEqual(body.get("code_length"), 6)
        self.assertNotIn("debug_code", body)
        self.assertTrue(otp_dev_session_active("+998901990011"))
        self.assertEqual(get_otp_dev_message_id("+998901990011"), "mid-99")

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider._request_json")
    def test_send_failure_does_not_leave_session(self, mock_request):
        from accounts.otp_dev_provider import OtpDevDeliveryError

        mock_request.side_effect = OtpDevDeliveryError("fail")
        res = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "901990022"},
            format="json",
        )
        self.assertEqual(res.status_code, 503)
        self.assertFalse(otp_dev_session_active("+998901990022"))

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider._request_json")
    def test_verify_flow_authenticates_user(self, mock_request):
        mock_request.side_effect = [
            {"message_id": "mid-v", "phone": "998901990033"},
            {
                "data": [
                    {"message_id": "mid-v", "phone": "998901990033"},
                ]
            },
        ]
        sent = self.client.post(
            "/api/v1/auth/phone/send-code/",
            {"phone": "901990033"},
            format="json",
        )
        self.assertEqual(sent.status_code, 200)
        verified = self.client.post(
            "/api/v1/auth/phone/verify/",
            {"phone": "901990033", "code": "112233"},
            format="json",
        )
        self.assertEqual(verified.status_code, 200, verified.content)
        self.assertIn("access", verified.json())

    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    def test_delivery_configured_without_sms_provider(self):
        with patch.dict("os.environ", {"SMS_PROVIDER": ""}, clear=False):
            self.assertTrue(is_phone_otp_delivery_configured())


@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "otp-dev-send-unit",
        }
    },
)
class OtpDevSendUnitTests(TestCase):
    @patch.dict("os.environ", _OTP_DEV_ENV, clear=False)
    @patch("accounts.otp_dev_provider._request_json")
    def test_send_stores_message_id(self, mock_request):
        mock_request.return_value = {
            "message_id": "abc",
            "phone": "998901111222",
        }
        send_phone_login_otp("+998901111222")
        self.assertEqual(get_otp_dev_message_id("+998901111222"), "abc")