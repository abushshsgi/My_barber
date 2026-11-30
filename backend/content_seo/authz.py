from __future__ import annotations

from rest_framework.exceptions import PermissionDenied

from accounts.admin_auth import AdminPrincipal
from accounts.content_roles import admin_has_capability


def assert_content_capability(request, capability: str) -> None:
    user = request.user
    if not user or not isinstance(user, AdminPrincipal):
        raise PermissionDenied()
    role = getattr(user.admin_account, "content_role", "super_admin")
    if not admin_has_capability(role, capability):
        raise PermissionDenied(detail="Content Studio uchun ruxsat yetarli emas.")


WORKFLOW_ACTION_CAPABILITIES = {
    "submit_review": "content.edit",
    "revert_draft": "content.edit",
    "reject": "content.review",
    "approve": "content.review",
    "archive": "content.edit",
    "schedule": "content.publish",
    "cancel_schedule": "content.publish",
}