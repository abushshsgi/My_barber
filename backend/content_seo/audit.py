from control_panel.models import AuditLog


def record_content_audit(
    request,
    action: str,
    target_id: str,
    target_name: str = "",
    before=None,
    after=None,
) -> None:
    try:
        admin = getattr(request, "user", None)
        admin_id = getattr(admin, "admin_id", None) or getattr(admin, "id", None)
        if not admin_id:
            return
        AuditLog.objects.create(
            admin_id=admin_id,
            action=action,
            target_type="seo_article",
            target_id=str(target_id or ""),
            target_name=target_name or "",
            before_json=before or {},
            after_json=after or {},
            ip=request.META.get("REMOTE_ADDR", "")[:64],
            user_agent=(request.META.get("HTTP_USER_AGENT", "") or "")[:255],
        )
    except Exception:
        return