from django.test import SimpleTestCase

from accounts.permissions import IsAdmin
from hair_advisor.admin_intelligence_views import (
    AdminHairAdvisorOperationsView,
    AdminIngredientListView,
    AdminUnknownIngredientsView,
)


class AdminIntelligencePermissionTests(SimpleTestCase):
    def test_admin_views_require_is_admin(self):
        for view_cls in (
            AdminIngredientListView,
            AdminUnknownIngredientsView,
            AdminHairAdvisorOperationsView,
        ):
            self.assertIn(IsAdmin, view_cls.permission_classes)