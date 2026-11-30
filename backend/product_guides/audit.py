from product_guides.models import Guide, GuideAuditLog


def record_guide_audit(
    *,
    action: str,
    guide: Guide | None = None,
    actor_admin_id: int | None = None,
    payload: dict | None = None,
) -> None:
    GuideAuditLog.objects.create(
        action=action,
        guide=guide,
        actor_admin_id=actor_admin_id,
        payload=payload or {},
    )