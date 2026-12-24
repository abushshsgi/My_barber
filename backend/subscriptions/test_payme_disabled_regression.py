"""PAYME_ENABLED=false regressiyasi: Click, hamyon balansi/tarixi va oldingi muvaffaqiyatli to'lovlar o'zgarmaydi."""

from decimal import Decimal

from django.conf import settings as django_settings
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import User
from barbers.models import Barber, BarberShopSubscriptionPayment
from subscriptions.models import SubscriptionPayment
from wallet.models import LedgerEntry
from wallet.payments import init_checkout, list_available_providers
from wallet.services.wallet_service import WalletService

_RATES = {
    **django_settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"],
    "subscription_checkout": "10000/minute",
    "wallet_topup": "10000/minute",
    "auth_ip": "10000/minute",
    "user": "10000/minute",
    "anon": "10000/minute",
}


def _click(order_id: str):
    return init_checkout(
        provider="click",
        amount=Decimal("10000"),
        order_id=order_id,
        return_url="https://mysaloon.uz/wallet",
    )


def _click_provider() -> dict:
    return next(p for p in list_available_providers() if p["id"] == "click")


@override_settings(
    DEBUG=True,
    PAYME_ENABLED=False,
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "payme-off-reg"}},
    REST_FRAMEWORK={**django_settings.REST_FRAMEWORK, "DEFAULT_THROTTLE_RATES": _RATES},
)
class PaymeOffUserRegressionTests(TestCase):
    def setUp(self):
        from wallet.payment_views import PaymentCheckoutView

        self._restore = PaymentCheckoutView.throttle_classes
        PaymentCheckoutView.throttle_classes = []
        self.user = User.objects.create_user(
            username="pd-reg",
            email="pd-reg@test.local",
            phone="+998901112299",
            password="TestPass123!",
            role=User.Role.USER,
            full_name="Payme Off Regression",
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)
        self.wallet = WalletService.ensure_wallet(self.user)
        self.topup = WalletService.top_up(
            wallet=self.wallet,
            amount=Decimal("75000"),
            idempotency_key="payme-off-reg-topup",
            metadata={"source": "click"},
        )

    def tearDown(self):
        from wallet.payment_views import PaymentCheckoutView

        PaymentCheckoutView.throttle_classes = self._restore

    def test_click_checkout_identical_with_payme_on_and_off(self):
        off = _click("o-reg-click")
        provider_off = _click_provider()
        with override_settings(PAYME_ENABLED=True):
            on = _click("o-reg-click")
            provider_on = _click_provider()
        self.assertEqual(off, on)
        self.assertEqual(provider_off, provider_on)
        self.assertTrue(provider_off["enabled"])
        self.assertNotIn("to'xtatilgan", off.message)

    def test_click_api_response_identical_with_payme_on_and_off(self):
        body = {"provider": "click", "amount": "10000", "order_id": "o-reg-api"}
        off = self.client.post("/api/v1/payments/checkout/", body, format="json")
        with override_settings(PAYME_ENABLED=True):
            on = self.client.post("/api/v1/payments/checkout/", body, format="json")
        self.assertEqual(off.status_code, on.status_code)
        self.assertEqual(off.data, on.data)
        self.assertNotEqual(off.data.get("message"), "")

    def test_click_client_confirm_still_cannot_mint_balance(self):
        self.client.post(
            "/api/v1/payments/confirm/",
            {"order_id": "o-reg-confirm", "provider": "click", "transaction_id": "tx-reg"},
            format="json",
        )
        self.wallet.refresh_from_db()
        self.assertEqual(self.wallet.balance, Decimal("75000"))

    def test_wallet_balance_and_history_survive_blocked_payme_attempts(self):
        entries_before = LedgerEntry.objects.filter(wallet=self.wallet).count()
        for provider in ("payme", "click"):
            self.client.post(
                "/api/v1/payments/checkout/",
                {"provider": provider, "amount": "20000"},
                format="json",
            )
        self.client.post(
            "/api/v1/subscriptions/checkout/",
            {"plan_code": "starter", "method": "payme", "return_url": "https://mysaloon.uz/x"},
            format="json",
        )

        self.wallet.refresh_from_db()
        self.assertEqual(self.wallet.balance, Decimal("75000"))
        self.assertEqual(LedgerEntry.objects.filter(wallet=self.wallet).count(), entries_before)

        me = self.client.get("/api/v1/wallet/me/")
        self.assertEqual(me.status_code, 200, me.data)
        self.assertEqual(Decimal(str(me.data["balance"])), Decimal("75000"))

        tx = self.client.get("/api/v1/wallet/transactions/")
        self.assertEqual(tx.status_code, 200, tx.data)
        rows = tx.data["results"]
        self.assertEqual(len(rows), entries_before)
        self.assertEqual(str(rows[0]["id"]), str(self.topup.id))
        self.assertEqual(rows[0]["entry_type"], LedgerEntry.EntryType.TOPUP)
        self.assertEqual(Decimal(str(rows[0]["amount"])), Decimal("75000"))

    def test_prior_successful_payments_stay_paid_and_listed(self):
        paid_at = timezone.now()
        history = [
            SubscriptionPayment.objects.create(
                user=self.user,
                plan_code="starter",
                amount_uzs=Decimal("9990"),
                amount_tiyin=999000,
                provider=provider,
                status=SubscriptionPayment.Status.PAID,
                order_id=f"sub-reg-history-{provider}",
                idempotency_key=f"sub-reg-history-{provider}",
                paid_at=paid_at,
            )
            for provider in ("payme", "click")
        ]
        res = self.client.post(
            "/api/v1/subscriptions/checkout/",
            {"plan_code": "plus", "method": "payme", "return_url": "https://mysaloon.uz/x"},
            format="json",
        )
        self.assertEqual(res.status_code, 503, res.data)

        for row in history:
            row.refresh_from_db()
            self.assertEqual(row.status, SubscriptionPayment.Status.PAID)
            self.assertEqual(row.paid_at, paid_at)
        self.assertEqual(
            set(SubscriptionPayment.objects.filter(user=self.user).values_list("order_id", flat=True)),
            {"sub-reg-history-payme", "sub-reg-history-click"},
        )


@override_settings(DEBUG=True, PAYME_ENABLED=False)
class PaymeOffBarberRegressionTests(TestCase):
    def setUp(self):
        self.barber = Barber.objects.create(
            email="shop-reg@test.uz",
            username="shop-reg@test.uz",
            full_name="Shop Regression",
            is_active=True,
            email_verified_at=timezone.now(),
        )

    def test_click_checkout_still_opens(self):
        from barbers.shop_subscription_payment import start_provider_checkout

        result = start_provider_checkout(
            barber=self.barber,
            plan_code="start",
            provider="click",
            return_url="https://barber.mysaloon.uz/barber/subscription",
        )
        self.assertEqual(result["provider"], "click")
        self.assertTrue(result["ok"])
        self.assertNotIn("to'xtatilgan", result.get("message") or "")
        payment = BarberShopSubscriptionPayment.objects.get(order_id=result["order_id"])
        self.assertEqual(payment.provider, "click")
        self.assertEqual(payment.status, BarberShopSubscriptionPayment.Status.PENDING)

    def test_click_debug_confirm_still_activates(self):
        from barbers.shop_subscription_payment import confirm_provider_payment, start_provider_checkout

        started = start_provider_checkout(
            barber=self.barber,
            plan_code="start",
            provider="click",
            return_url="https://barber.mysaloon.uz/barber/subscription",
        )
        sub = confirm_provider_payment(barber=self.barber, order_id=started["order_id"], provider="click")
        self.assertIsNotNone(sub)
        payment = BarberShopSubscriptionPayment.objects.get(order_id=started["order_id"])
        self.assertEqual(payment.status, BarberShopSubscriptionPayment.Status.PAID)

    def test_payme_paid_before_switch_stays_paid(self):
        from barbers.shop_subscription_payment import confirm_provider_payment

        with override_settings(PAYME_ENABLED=True):
            from barbers.shop_subscription_payment import start_provider_checkout

            started = start_provider_checkout(
                barber=self.barber,
                plan_code="start",
                provider="payme",
                return_url="https://barber.mysaloon.uz/barber/subscription",
            )
            sub_before = confirm_provider_payment(
                barber=self.barber, order_id=started["order_id"], provider="payme"
            )
        payment = BarberShopSubscriptionPayment.objects.get(order_id=started["order_id"])
        self.assertEqual(payment.status, BarberShopSubscriptionPayment.Status.PAID)
        paid_at = payment.paid_at

        sub_after = confirm_provider_payment(barber=self.barber, order_id=started["order_id"], provider="payme")
        self.assertEqual(getattr(sub_after, "pk", None), getattr(sub_before, "pk", None))
        payment.refresh_from_db()
        self.assertEqual(payment.status, BarberShopSubscriptionPayment.Status.PAID)
        self.assertEqual(payment.paid_at, paid_at)
