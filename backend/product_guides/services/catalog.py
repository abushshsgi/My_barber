from __future__ import annotations

from fnmatch import fnmatch

from django.db.models import Prefetch, Q
from django.utils import timezone

from product_guides.models import FeatureAnnouncement, Guide, GuideStep, GuideStepTranslation, GuideTranslation


def route_matches(patterns: list, path: str) -> bool:
    if not patterns:
        return True
    normalized = path.split("?")[0].rstrip("/") or "/"
    for pattern in patterns:
        pat = (pattern or "").rstrip("/") or "/"
        if pat.endswith("*"):
            prefix = pat[:-1].rstrip("/") or "/"
            if normalized == prefix or normalized.startswith(prefix + "/"):
                return True
            if fnmatch(normalized, pat):
                return True
        elif normalized == pat or normalized.startswith(pat + "/"):
            return True
    return False


def guides_for_context(
    *,
    audience: str,
    locale: str,
    route_path: str,
    admin_role: str | None = None,
) -> list[Guide]:
    qs = (
        Guide.objects.filter(
            audience=audience,
            is_enabled=True,
            status=Guide.Status.PUBLISHED,
            published_version__isnull=False,
        )
        .select_related("published_version")
        .prefetch_related(
            Prefetch(
                "published_version__translations",
                queryset=GuideTranslation.objects.filter(locale=locale),
                to_attr="_locale_translations",
            )
        )
        .order_by("sort_order", "stable_id")
    )
    results: list[Guide] = []
    for guide in qs:
        if guide.role_visibility and admin_role:
            if not any(admin_has_role_cap(admin_role, cap) for cap in guide.role_visibility):
                continue
        if not route_matches(guide.route_patterns, route_path):
            continue
        trans = getattr(guide.published_version, "_locale_translations", [])
        if not trans:
            continue
        results.append(guide)
    return results


def admin_has_role_cap(role: str, cap: str) -> bool:
    from accounts.content_roles import admin_has_capability

    return admin_has_capability(role, cap)


def serialize_guide_summary(guide: Guide, locale: str) -> dict:
    version = guide.published_version
    trans = next(
        (t for t in version.translations.filter(locale=locale)),
        version.translations.filter(locale="uz").first(),
    )
    return {
        "stable_id": guide.stable_id,
        "audience": guide.audience,
        "category": guide.category,
        "route_patterns": guide.route_patterns,
        "version_number": version.version_number if version else 0,
        "title": trans.title if trans else guide.stable_id,
        "description": trans.description if trans else "",
    }


def serialize_guide_detail(guide: Guide, locale: str) -> dict:
    version = guide.published_version
    trans = (
        version.translations.filter(locale=locale).first()
        or version.translations.filter(locale="uz").first()
    )
    steps = []
    for step in version.steps.prefetch_related("translations").all():
        st = (
            step.translations.filter(locale=locale).first()
            or step.translations.filter(locale="uz").first()
        )
        steps.append(
            {
                "stable_step_id": step.stable_step_id,
                "sort_order": step.sort_order,
                "step_kind": step.step_kind,
                "target_id": step.target_id,
                "route_path": step.route_path,
                "allow_skip": step.allow_skip,
                "meta": step.meta,
                "title": st.title if st else "",
                "body": st.body if st else "",
                "primary_cta": st.primary_cta if st else "",
                "secondary_cta": st.secondary_cta if st else "",
            }
        )
    return {
        **serialize_guide_summary(guide, locale),
        "completion_message": trans.completion_message if trans else "",
        "steps": steps,
    }


def active_announcements(*, audience: str, locale: str) -> list[dict]:
    now = timezone.now()
    qs = FeatureAnnouncement.objects.filter(
        audience=audience,
        is_enabled=True,
        starts_at__lte=now,
    ).filter(Q(ends_at__isnull=True) | Q(ends_at__gte=now))
    out = []
    for row in qs.select_related("linked_guide"):
        trans = row.translations.get(locale) or row.translations.get("uz") or {}
        out.append(
            {
                "stable_id": row.stable_id,
                "title": trans.get("title", ""),
                "body": trans.get("body", ""),
                "dismissible": row.dismissible,
                "linked_guide_stable_id": row.linked_guide.stable_id if row.linked_guide else None,
            }
        )
    return out