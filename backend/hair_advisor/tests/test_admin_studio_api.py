from django.test import TestCase
from rest_framework.test import APIClient

from accounts.admin_auth import AdminPrincipal
from accounts.models import AdminAccount
from accounts.models import User
from hair_advisor.models import HairProduct, Ingredient, UnknownIngredientOccurrence


class HairAdvisorAdminStudioApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = AdminAccount.objects.create(email="ha-admin@test.uz", password="secret")
        self.client.force_authenticate(user=AdminPrincipal(self.admin))
        self.user = User.objects.create_user(
            username="cust",
            email="cust@test.uz",
            password="TestPass123!",
            phone="+998901234567",
            role=User.Role.USER,
        )
        self.customer = APIClient()
        self.customer.force_authenticate(user=self.user)

    def test_stats_requires_admin(self):
        res = self.customer.get("/api/v1/admin/hair-advisor/stats/")
        self.assertIn(res.status_code, (401, 403))

    def test_stats_extended_fields(self):
        HairProduct.objects.create(name="Shampoo A", brand="Brand", barcode="123")
        Ingredient.objects.create(inci_name="Aqua", normalized_name="aqua")
        UnknownIngredientOccurrence.objects.create(raw_token="FooBarToken", normalized_token="foobartoken")
        res = self.client.get("/api/v1/admin/hair-advisor/stats/")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIn("hair_products_total", body)
        self.assertIn("unknown_ingredients_open", body)
        self.assertGreaterEqual(body["hair_products_total"], 1)

    def test_product_list_filter_pagination(self):
        for i in range(3):
            HairProduct.objects.create(name=f"Prod {i}", brand="X", barcode=f"99{i}")
        res = self.client.get("/api/v1/admin/hair-advisor/products/?q=Prod&page=1&page_size=2")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["page_size"], 2)
        self.assertEqual(len(data["results"]), 2)
        self.assertGreaterEqual(data["count"], 3)

    def test_product_patch_and_audit(self):
        hp = HairProduct.objects.create(name="Old", brand="B", barcode="111")
        res = self.client.patch(
            f"/api/v1/admin/hair-advisor/products/{hp.pk}/",
            {"name": "New name", "mark_verified": True},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        hp.refresh_from_db()
        self.assertEqual(hp.name, "New name")
        detail = self.client.get(f"/api/v1/admin/hair-advisor/products/{hp.pk}/")
        self.assertEqual(detail.status_code, 200)
        self.assertTrue(detail.json()["product"]["audit_history"])

    def test_ingredient_list_pagination_and_patch(self):
        Ingredient.objects.create(inci_name="Glycerin", normalized_name="glycerin")
        res = self.client.get("/api/v1/admin/hair-advisor/ingredients/?q=gly&page=1&page_size=10")
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(res.json()["count"], 1)
        ing = Ingredient.objects.first()
        res = self.client.patch(
            f"/api/v1/admin/hair-advisor/ingredients/{ing.pk}/",
            {"synonyms": ["GLYCEROL"], "mark_verified": True},
            format="json",
        )
        self.assertEqual(res.status_code, 200)

    def test_unknown_link_and_alias(self):
        ing = Ingredient.objects.create(inci_name="Water", normalized_name="water")
        occ = UnknownIngredientOccurrence.objects.create(raw_token="Aqua Special", normalized_token="aqua special")
        res = self.client.post(
            "/api/v1/admin/hair-advisor/unknown-ingredients/",
            {"occurrence_id": occ.pk, "ingredient_id": ing.pk, "action": "alias"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        ing.refresh_from_db()
        occ.refresh_from_db()
        self.assertEqual(occ.status, UnknownIngredientOccurrence.Status.LINKED)
        self.assertIn("Aqua Special", ing.synonyms)

    def test_operations_privacy_shape(self):
        res = self.client.get("/api/v1/admin/hair-advisor/operations/")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIn("failed_scans", body)
        self.assertIn("recent_analyses", body)
        if body["recent_analyses"]:
            row = body["recent_analyses"][0]
            self.assertNotIn("result", row)