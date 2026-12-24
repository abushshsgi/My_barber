"""PAYME_ENABLED=false — yangi Payme to'lovi yopiq, mavjud yozuvlar va hamyon o'zgarmaydi."""

from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.conf import settings as django_settings
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import User
from ai.models import MorphAiSettings
from barbers.models import Barber, BarberShopSubscriptionPayment
from subscriptions.models import SubscriptionPayment, UserSubscription
from subscriptions.payme_client import PaymeDisabled, PaymeError, receipts_create, receipts_send
from subscriptions.payment import build_subscription_order_id
from wallet.payments import init_checkout, list_available_providers
from wallet.services.wallet_service import WalletService

_RATES = {
    **django_settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
    "subscription_checkout": "10000/minute",
    "subscription_confirm": "10000/minute",
    "subscription_ip": "10000/minute",
    "subscription_payment_status": "10000/minute",
    "wallet_topup": "10000/minute",
    "auth_ip": "10000/minute",
    "user": "10000/minute",
    "anon": "10000/minute",
}


def _user(tag: str) -> User:
    return User.objects.create_user(
        username=f"pd-{tag}",
        email=f"pd-{tag}@test.local",
        phone=f"+99890{abs(hash(tag)) % 10_000_000:07d}",
        password="TestPass123!",
        role=User.Role.USER,
        full_name="Payme Disabled",
    )


def _receipt(*, rid: str, state: int, order_id: str, amount_tiyin: int) -> dict:
    return {
        "_id": rid,
        "state": state,
        "amount": amount_tiyin,
        "account": [{"name": "order_id", "value": order_id}],
        "card": None,
    }


@override_settings(
    DEBUG=True,
    MORPH_ENTITLEMENT_BYPASS=False,
    PAYME_ENABLED=False,
    PAYME_MERCHANT_ID="test-kassa-id",
    PAYME_SECRET_KEY="test-kassa-secret",
    PAYME_SANDBOX=True,
    PAYME_ALLOW_LIVE=False,
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "payme-off"}},
    REST_FRAMEWORK={**django_settings.REST_FRAMEWORK, "DEFAULT_THROTTLE_RATES": _RATES},
)
class PaymeDisabledTests(TestCase):
    def setUp(self):
        from subscriptions.views import (
            FlashTryonCheckoutView,
            SubscriptionCheckoutView,
            SubscriptionConfirmView,
            SubscriptionPaymentStatusView,
        )
        from wallet.payment_views import PaymentCheckoutView, PaymentProvidersView

        self._views = [
            SubscriptionCheckoutView,
            SubscriptionConfirmView,
            SubscriptionPaymentStatusView,
            FlashTryonCheckoutView,
            PaymentCheckoutView,
            PaymentProvidersView,
        ]
        self._restore = [(view, view.throttle_classes) for view in self._views]
        for view in self._views:
            view.throttle_classes = []
        MorphAiSettings.load()
        self.user = _user("main")
        self.user.morph_free_tryon_eligible = False
        self.user.date_joined = timezone.now() - timedelta(days=3)
        self.user.save(update_fields=["morph_free_tryon_eligible", "date_joined"])
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)
        self.wallet = WalletService.ensure_wallet(self.user)
        WalletService.top_up(
            wallet=self.wallet,
            amount=Decimal("50000"),
            idempotency_key="payme-off-topup",
            metadata={"source": "test"},
        )

    def tearDown(self):
        for view, classes in self._restore:
            view.throttle_classes = classes

    def _pending_payment(self, *, rid: str = "pendingrcpt01") -> SubscriptionPayment:
        order_id = build_subscription_order_id(user_id=self.user.pk, plan_code="starter", amount=9990)
        return SubscriptionPayment.objects.create(
            user=self.user,
            plan_code="starter",
            amount_uzs=Decimal("9990"),
            amount_tiyin=999000,
            provider="payme",
            status=SubscriptionPayment.Status.PENDING,
            order_id=order_id,
            payme_receipt_id=rid,
            payme_state=0,
            idempotency_key=f"sub-payme-{order_id}",
            checkout_url=f"https://checkout.test.paycom.uz/{rid}",
        )

    # --- yangi to'lov yopiq ---

    @patch("subscriptions.payme_service.receipts_create")
    def test_subscription_checkout_blocked(self, create):
        for method in ("payme", "wallet", "click", ""):
            res = self.client.post(
                "/api/v1/subscriptions/checkout/",
                {"plan_code": "starter", "method": method, "return_url": "https://mysaloon.uz/subscriptions/payme"},
                format="json",
            )
            self.assertEqual(res.status_code, 503, (method, res.data))
            self.assertEqual(res.data["code"], "payme_disabled")
        create.assert_not_called()
        self.assertFalse(SubscriptionPayment.objects.filter(user=self.user).exists())
        self.assertFalse(UserSubscription.objects.filter(user=self.user).exists())

    @patch("subscriptions.payme_client.receipts_create")
    def test_flash_checkout_blocked(self, create):
        self.user.date_joined = timezone.now() - timedelta(minutes=2)
        self.user.save(update_fields=["date_joined"])
        me = self.client.get("/api/v1/subscriptions/me/")
        self.assertFalse(me.data["flash_tryon"]["can_buy"])
        res = self.client.post(
            "/api/v1/subscriptions/flash-tryon/checkout/",
            {"return_url": "https://mysaloon.uz/subscriptions/payme"},
            format="json",
        )
        self.assertEqual(res.status_code, 503, res.data)
        self.assertEqual(res.data["code"], "payme_disabled")
        create.assert_not_called()
        self.assertFalse(SubscriptionPayment.objects.filter(user=self.user).exists())

    def test_reusable_pending_receipt_not_reopened(self):
        pending = self._pending_payment()
        res = self.client.post(
            "/api/v1/subscriptions/checkout/",
            {"plan_code": "starter", "method": "payme", "return_url": "https://mysaloon.uz/subscriptions/payme"},
            format="json",
        )
        self.assertEqual(res.status_code, 503)
        self.assertNotIn("checkout_url", res.data)
        pending.refresh_from_db()
        self.assertEqual(pending.status, SubscriptionPayment.Status.PENDING)

    def test_low_level_receipt_calls_refuse(self):
        with patch("subscriptions.payme_client._rpc") as rpc:
            with self.assertRaises(PaymeDisabled):
                receipts_create(amount_tiyin=100000, account={"order_id": "sub-1-starter-1000-x"})
            with self.assertRaises(PaymeDisabled):
                receipts_send(receipt_id="abcdef123456", phone="998901234567")
            rpc.assert_not_called()

    # --- flag mijozlarga ---

    def test_flag_exposed_to_clients(self):
        anon = APIClient()
        plans = anon.get("/api/v1/subscriptions/plans/")
        self.assertEqual(plans.status_code, 200)
        self.assertEqual(plans.data["payments"], {"payme_enabled": False})
        me = self.client.get("/api/v1/subscriptions/me/")
        self.assertEqual(me.data["payments"], {"payme_enabled": False})
        providers = self.client.get("/api/v1/payments/providers/")
        payme = next(p for p in providers.data["providers"] if p["id"] == "payme")
        self.assertFalse(payme["enabled"])
        self.assertFalse(payme["configured"])
        click = next(p for p in providers.data["providers"] if p["id"] == "click")
        self.assertTrue(click["enabled"])

    @override_settings(PAYME_ENABLED=True)
    def test_flag_true_restores_availability(self):
        plans = APIClient().get("/api/v1/subscriptions/plans/")
        self.assertEqual(plans.data["payments"], {"payme_enabled": True})
        payme = next(p for p in list_available_providers() if p["id"] == "payme")
        self.assertTrue(payme["enabled"])

    # --- mavjud cheklar xavfsiz ---

    @patch("subscriptions.payme_service.receipts_check", return_value=0)
    @patch("subscriptions.payme_service.receipts_get")
    def test_pending_status_poll_keeps_pending_and_hides_checkout_url(self, get, _check):
        pending = self._pending_payment()
        get.return_value = _receipt(rid="pendingrcpt01", state=0, order_id=pending.order_id, amount_tiyin=999000)
        res = self.client.get(f"/api/v1/subscriptions/payments/{pending.order_id}/")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["status"], "pending")
        self.assertIsNone(res.data["checkout_url"])
        self.assertFalse(res.data["payme_enabled"])
        pending.refresh_from_db()
        self.assertEqual(pending.status, SubscriptionPayment.Status.PENDING)
        self.assertEqual(pending.checkout_url, "https://checkout.test.paycom.uz/pendingrcpt01")

    @patch("subscriptions.payme_service.receipts_check", return_value=0)
    @patch(
        "subscriptions.payme_service.receipts_get",
        side_effect=PaymeError("Payme sandboxga ulanib bo'lmadi."),
    )
    def test_status_poll_failure_does_not_touch_pending(self, _get, _check):
        pending = self._pending_payment()
        res = self.client.get(f"/api/v1/subscriptions/payments/{pending.order_id}/")
        self.assertEqual(res.status_code, 200, res.data)
        pending.refresh_from_db()
        self.assertEqual(pending.status, SubscriptionPayment.Status.PENDING)
        self.assertIsNone(pending.completed_at)

    @patch("subscriptions.payme_service.receipts_check", return_value=4)
    @patch("subscriptions.payme_service.receipts_get")
    def test_receipt_paid_before_switch_still_activates(self, get, _check):
        pending = self._pending_payment(rid="paidbefore01")
        get.return_value = _receipt(rid="paidbefore01", state=4, order_id=pending.order_id, amount_tiyin=999000)
        with self.captureOnCommitCallbacks(execute=True):
            res = self.client.get(f"/api/v1/subscriptions/payments/{pending.order_id}/")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["status"], "paid")
        self.assertTrue(UserSubscription.objects.filter(user=self.user, status="active").exists())

    def test_completed_payment_and_wallet_untouched(self):
        paid = SubscriptionPayment.objects.create(
            user=self.user,
            plan_code="starter",
            amount_uzs=Decimal("9990"),
            amount_tiyin=999000,
            provider="payme",
            status=SubscriptionPayment.Status.PAID,
            order_id="sub-paid-history-1",
            payme_receipt_id="historyrcpt1",
            idempotency_key="sub-payme-history-1",
            paid_at=timezone.now(),
        )
        self.client.post(
            "/api/v1/subscriptions/checkout/",
            {"plan_code": "plus", "method": "payme", "return_url": "https://mysaloon.uz/x"},
            format="json",
        )
        paid.refresh_from_db()
        self.assertEqual(paid.status, SubscriptionPayment.Status.PAID)
        wallet = self.client.get("/api/v1/wallet/me/")
        self.assertEqual(wallet.status_code, 200, wallet.data)
        self.wallet.refresh_from_db()
        self.assertEqual(self.wallet.balance, Decimal("50000"))
        tx = self.client.get("/api/v1/wallet/transactions/")
        self.assertEqual(tx.status_code, 200)

    # --- umumiy /payments/ va hamyon ---

    def test_wallet_provider_checkout_payme_blocked_click_unaffected(self):
        payme = self.client.post(
            "/api/v1/payments/checkout/",
            {"provider": "payme", "amount": "10000"},
            format="json",
        )
        self.assertEqual(payme.status_code, 503, payme.data)
        self.assertIsNone(payme.data["checkout_url"])
        self.assertIn("to'xtatilgan", payme.data["message"])
        click = init_checkout(provider="click", amount=Decimal("10000"), order_id="o-1", return_url="https://x")
        self.assertNotIn("to'xtatilgan", click.message)


@override_settings(DEBUG=True, PAYME_ENABLED=False)
class BarberShopPaymeDisabledTests(TestCase):
    def setUp(self):
        self.barber = Barber.objects.create(
            email="shop-payme-off@test.uz",
            username="shop-payme-off@test.uz",
            full_name="Shop Payme Off",
            is_active=True,
            email_verified_at=timezone.now(),
        )

    def test_checkout_payme_blocked(self):
        from barbers.shop_subscription_payment import start_provider_checkout

        with self.assertRaises(RuntimeError):
            start_provider_checkout(
                barber=self.barber,
                plan_code="start",
                provider="payme",
                return_url="https://barber.mysaloon.uz/barber/subscription",
            )
        self.assertFalse(BarberShopSubscriptionPayment.objects.filter(barber=self.barber).exists())

    def test_checkout_view_returns_503(self):
        from barbers.barber_auth import encode_barber_tokens
        from barbers.shop_subscription_views import BarberShopCheckoutView

        restore = BarberShopCheckoutView.throttle_classes
        BarberShopCheckoutView.throttle_classes = []
        try:
            client = APIClient()
            access, _ = encode_barber_tokens(self.barber.id)
            client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
            res = client.post(
                "/api/v1/barber/subscription/checkout/",
                {"plan_code": "start", "method": "payme"},
                format="json",
            )
        finally:
            BarberShopCheckoutView.throttle_classes = restore
        self.assertEqual(res.status_code, 503, getattr(res, "data", None))
        self.assertEqual(res.data["code"], "payme_disabled")

    def test_debug_confirm_cannot_mark_pending_payme_paid(self):
        from barbers.shop_plans import plan_price
        from barbers.shop_subscription_payment import build_order_id, confirm_provider_payment

        amount = plan_price("start")
        order_id = build_order_id(barber_id=self.barber.pk, plan_code="start", amount=int(amount))
        payment = BarberShopSubscriptionPayment.objects.create(
            barber=self.barber,
            plan_code="start",
            amount_uzs=amount,
            provider="payme",
            status=BarberShopSubscriptionPayment.Status.PENDING,
            order_id=order_id,
            idempotency_key="bsub-payme-off-1",
        )
        with self.assertRaises(RuntimeError):
            confirm_provider_payment(barber=self.barber, order_id=order_id, provider="payme")
        payment.refresh_from_db()
        self.assertEqual(payment.status, BarberShopSubscriptionPayment.Status.PENDING)
        self.assertIsNone(payment.paid_at)
