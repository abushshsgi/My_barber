"""Barber salon yaratgandan keyin mijoz katalogida ko'rinish."""

from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.uz_regions import UzRegion
from barbers.barber_auth import encode_barber_tokens
from barbers.models import Barber
from barbers.shop_plans import PLAN_START
from barbers.shop_subscription_services import activate_subscription
from salons.models import Salon, SalonMembership
from salons.owner_setup import ensure_owner_membership_active, sync_owner_region_from_salon
from testing.cache_clear import clear_http_response_cache

User = get_user_model()


def _customer_token(user) -> str:
    return str(RefreshToken.for_user(user).access_token)


def _entitle_salon_trial(salon: Salon) -> None:
    now = timezone.now()
    salon.subscription_status = Salon.SubscriptionStatus.TRIAL
    salon.trial_started_at = now
    salon.trial_ends_at = now + timedelta(days=21)
    salon.trial_value_uzs = 99_990
    salon.save(
        update_fields=[
            "subscription_status",
            "trial_started_at",
            "trial_ends_at",
            "trial_value_uzs",
            "updated_at",
        ]
    )


class OwnerCatalogVisibilityTests(TestCase):
    def setUp(self):
        clear_http_response_cache()
        self.barber = Barber.objects.create(
            email="owner-catalog@test.uz",
            username="owner-catalog@test.uz",
            full_name="Catalog Owner",
            work_mode=Barber.WorkMode.SALON,
            onboarding_flow=Barber.OnboardingFlow.OWNER,
            region="",
        )
        self.barber.set_password("StrongPass123")
        self.barber.save()
        access, _ = encode_barber_tokens(self.barber.id)
        self.barber_client = APIClient()
        self.barber_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

        self.customer = User.objects.create_user(
            username="901112233@phone.mysaloon.local",
            email="901112233@phone.mysaloon.local",
            phone="+998901112233",
            password="unused",
            region=UzRegion.TOSHKENT_SH,
        )
        self.customer_client = APIClient()
        self.customer_client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {_customer_token(self.customer)}"
        )

    def _create_salon_payload(self, name: str):
        return {
            "name": name,
            "description": "Test salon",
            "latitude": 41.2995,
            "longitude": 69.2401,
            "address": "Toshkent, test ko'cha",
            "phone": "+998901112233",
            "languages": ["uz"],
            "closed_weekdays": [],
            "hours": [
                {"weekday": 0, "open_time": "09:00", "close_time": "18:00"},
            ],
            "services": [
                {
                    "name": "Soch olish",
                    "price": 50000,
                    "duration_minutes": 30,
                },
            ],
        }

    def test_owner_salon_hidden_without_sub_or_trial(self):
        payload = self._create_salon_payload("Hidden No Sub Salon")
        create_res = self.barber_client.post("/api/v1/salons/", payload, format="json")
        self.assertEqual(create_res.status_code, 201, create_res.content)
        salon_id = create_res.json()["id"]
        salon = Salon.objects.get(pk=salon_id)
        self.assertEqual(salon.subscription_status, Salon.SubscriptionStatus.NONE)

        list_res = self.customer_client.get("/api/v1/salons/")
        results = list_res.json().get("results", list_res.json())
        self.assertNotIn(salon_id, {row["id"] for row in results})
        self.assertEqual(self.customer_client.get(f"/api/v1/salons/{salon_id}/").status_code, 404)

    def test_owner_salon_visible_for_customer_in_same_region(self):
        payload = self._create_salon_payload("Katalog Test Salon")
        create_res = self.barber_client.post(
            "/api/v1/salons/",
            payload,
            format="json",
        )
        self.assertEqual(create_res.status_code, 201, create_res.content)
        salon_id = create_res.json()["id"]
        _entitle_salon_trial(Salon.objects.get(pk=salon_id))

        self.barber.refresh_from_db()
        self.assertEqual(self.barber.region, UzRegion.TOSHKENT_SH)

        mem = SalonMembership.objects.get(salon_id=salon_id, barber=self.barber)
        self.assertEqual(mem.invite_state, SalonMembership.InviteState.ACTIVE)
        self.assertIsNotNone(mem.activated_at)

        list_res = self.customer_client.get("/api/v1/salons/")
        self.assertEqual(list_res.status_code, 200)
        body = list_res.json()
        results = body.get("results", body)
        ids = {row["id"] for row in results}
        self.assertIn(salon_id, ids)

        detail_res = self.customer_client.get(f"/api/v1/salons/{salon_id}/")
        self.assertEqual(detail_res.status_code, 200)
        self.assertEqual(detail_res.json()["name"], "Katalog Test Salon")

    def test_owner_salon_visible_with_shop_subscription(self):
        payload = self._create_salon_payload("Paid Sub Salon")
        create_res = self.barber_client.post("/api/v1/salons/", payload, format="json")
        self.assertEqual(create_res.status_code, 201)
        salon_id = create_res.json()["id"]
        activate_subscription(
            barber=self.barber,
            plan_code=PLAN_START,
            source="admin",
            price_uzs=Decimal("99990"),
        )
        salon = Salon.objects.get(pk=salon_id)
        self.assertEqual(salon.subscription_status, Salon.SubscriptionStatus.ACTIVE)

        list_res = self.customer_client.get("/api/v1/salons/")
        results = list_res.json().get("results", list_res.json())
        self.assertIn(salon_id, {row["id"] for row in results})

    def test_sync_owner_region_from_coords(self):
        salon = Salon.objects.create(
            name="Region Sync Salon",
            owner_barber=self.barber,
            latitude=41.2995,
            longitude=69.2401,
            is_published=True,
        )
        sync_owner_region_from_salon(self.barber, salon)
        self.barber.refresh_from_db()
        self.assertEqual(self.barber.region, UzRegion.TOSHKENT_SH)

    def test_sync_owner_region_force_overwrites_wrong_region(self):
        self.barber.region = UzRegion.BUXORO
        self.barber.save(update_fields=["region"])
        salon = Salon.objects.create(
            name="Force Region Salon",
            owner_barber=self.barber,
            latitude=41.2995,
            longitude=69.2401,
            address="Toshkent, test",
            is_published=True,
        )
        sync_owner_region_from_salon(self.barber, salon, force=True)
        self.barber.refresh_from_db()
        self.assertEqual(self.barber.region, UzRegion.TOSHKENT_SH)

    def test_ensure_owner_membership_active_upgrades_na(self):
        salon = Salon.objects.create(
            name="Membership Salon",
            owner_barber=self.barber,
            latitude=41.31,
            longitude=69.27,
            is_published=True,
        )
        SalonMembership.objects.create(
            barber=self.barber,
            salon=salon,
            role=SalonMembership.Role.OWNER,
            invite_state=SalonMembership.InviteState.NA,
        )
        mem = ensure_owner_membership_active(self.barber, salon)
        self.assertEqual(mem.invite_state, SalonMembership.InviteState.ACTIVE)

    def test_salon_hidden_when_owner_region_empty_without_sync(self):
        """Region backfill/sync bo'lmasa — mijoz katalogida chiqmasin."""
        salon = Salon.objects.create(
            name="No Region Salon",
            owner_barber=self.barber,
            latitude=41.2995,
            longitude=69.2401,
            address="Toshkent",
            is_published=True,
            subscription_status=Salon.SubscriptionStatus.TRIAL,
            trial_ends_at=timezone.now() + timedelta(days=7),
        )
        self.assertEqual(self.barber.region, "")

        list_res = self.customer_client.get("/api/v1/salons/")
        self.assertEqual(list_res.status_code, 200)
        results = list_res.json().get("results", list_res.json())
        ids = {row["id"] for row in results}
        self.assertNotIn(salon.id, ids)

        detail_res = self.customer_client.get(f"/api/v1/salons/{salon.id}/")
        self.assertEqual(detail_res.status_code, 404)

    def test_anon_catalog_lists_published_salon(self):
        payload = self._create_salon_payload("Anon Visible Salon")
        create_res = self.barber_client.post("/api/v1/salons/", payload, format="json")
        self.assertEqual(create_res.status_code, 201)
        salon_id = create_res.json()["id"]
        _entitle_salon_trial(Salon.objects.get(pk=salon_id))

        anon = APIClient()
        list_res = anon.get("/api/v1/salons/")
        self.assertEqual(list_res.status_code, 200)
        results = list_res.json().get("results", list_res.json())
        self.assertTrue(any(row["id"] == salon_id for row in results))

    def test_owner_listed_in_staff_when_entitled(self):
        payload = self._create_salon_payload("Staff Owner Salon")
        create_res = self.barber_client.post("/api/v1/salons/", payload, format="json")
        self.assertEqual(create_res.status_code, 201, create_res.content)
        salon_id = create_res.json()["id"]
        _entitle_salon_trial(Salon.objects.get(pk=salon_id))

        staff_res = self.customer_client.get(f"/api/v1/salons/{salon_id}/staff/")
        self.assertEqual(staff_res.status_code, 200)
        staff = staff_res.json()
        self.assertGreaterEqual(len(staff), 1)
        owner_row = staff[0]
        self.assertEqual(owner_row["id"], self.barber.id)
        self.assertEqual(owner_row["role"], "owner")
        self.assertIn("is_bookable", owner_row)
        self.assertTrue(owner_row["is_bookable"])

    def test_owner_hidden_from_staff_without_entitlement(self):
        payload = self._create_salon_payload("Staff Hidden Salon")
        create_res = self.barber_client.post("/api/v1/salons/", payload, format="json")
        self.assertEqual(create_res.status_code, 201)
        salon_id = create_res.json()["id"]
        self.assertEqual(
            self.customer_client.get(f"/api/v1/salons/{salon_id}/staff/").status_code,
            404,
        )

    def test_barber_services_returns_owner_linked_services(self):
        payload = self._create_salon_payload("Barber Services Salon")
        create_res = self.barber_client.post("/api/v1/salons/", payload, format="json")
        self.assertEqual(create_res.status_code, 201, create_res.content)
        salon_id = create_res.json()["id"]
        _entitle_salon_trial(Salon.objects.get(pk=salon_id))

        svc_res = self.customer_client.get(
            f"/api/v1/salons/{salon_id}/barber-services/?barber={self.barber.id}",
        )
        self.assertEqual(svc_res.status_code, 200, svc_res.content)
        services = svc_res.json()
        self.assertGreaterEqual(len(services), 1)
        self.assertTrue(all(s.get("barber") in (None, self.barber.id) for s in services))

    def test_detail_services_exclude_worker_services(self):
        from barbers.models import BarberProfile
        from salons.models import Service

        payload = self._create_salon_payload("Owner Only Services Salon")
        create_res = self.barber_client.post("/api/v1/salons/", payload, format="json")
        self.assertEqual(create_res.status_code, 201, create_res.content)
        salon_id = create_res.json()["id"]
        _entitle_salon_trial(Salon.objects.get(pk=salon_id))

        worker = Barber.objects.create(
            email="worker-catalog@test.uz",
            username="worker-catalog@test.uz",
            full_name="Worker",
            region=UzRegion.TOSHKENT_SH,
        )
        BarberProfile.objects.get_or_create(barber=worker)
        Service.objects.create(
            salon_id=salon_id,
            barber=worker,
            name="Worker only",
            price=40000,
            duration_minutes=30,
            is_active=True,
        )

        detail_res = self.customer_client.get(f"/api/v1/salons/{salon_id}/")
        self.assertEqual(detail_res.status_code, 200)
        names = {s["name"] for s in detail_res.json()["services"]}
        self.assertIn("Soch olish", names)
        self.assertNotIn("Worker only", names)
