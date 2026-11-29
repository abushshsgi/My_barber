from rest_framework.permissions import BasePermission

from accounts.admin_auth import AdminPrincipal
from accounts.content_roles import admin_has_capability


class RequireContentCapability(BasePermission):
    """Drf view must set `required_content_capability = \"content.*\"`."""

    def has_permission(self, request, view):
        required = getattr(view, "required_content_capability", None)
        if not required:
            return True
        user = request.user
        if not user or not isinstance(user, AdminPrincipal):
            return False
        role = getattr(user.admin_account, "content_role", "super_admin")
        return admin_has_capability(role, required)