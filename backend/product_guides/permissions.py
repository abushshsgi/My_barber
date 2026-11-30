from rest_framework.permissions import BasePermission

from accounts.admin_auth import AdminPrincipal
from accounts.content_roles import admin_has_capability


class RequireGuidesCapability(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not user or not isinstance(user, AdminPrincipal):
            return False
        role = getattr(user.admin_account, "content_role", "super_admin")
        return admin_has_capability(role, "content.super") or admin_has_capability(role, "content.edit")