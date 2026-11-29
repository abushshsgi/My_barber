from __future__ import annotations

from django.db.models import Q

from content_seo.models import SeoArticle
from content_seo.services.article_service import is_article_live
from content_seo.services.seo_validation_service import build_summary

LOCALES = ("uz", "ru", "en")


def article_groups_list(
    *,
    search: str = "",
    category: str = "",
    locale: str = "",
    status_filter: str = "",
    workflow: str = "",
    page: int = 1,
    page_size: int = 25,
) -> dict:
    qs = SeoArticle.objects.all()
    if search:
        qs = qs.filter(
            Q(title__icontains=search) | Q(slug__icontains=search) | Q(excerpt__icontains=search)
        )
    if category:
        qs = qs.filter(category=category)
    if locale:
        qs = qs.filter(locale=locale)
    if status_filter:
        qs = qs.filter(status=status_filter)
    if workflow:
        qs = qs.filter(workflow_status=workflow)

    slugs = [row["slug"] for row in qs.values("slug").distinct()]
    groups = []
    for slug in slugs:
        rows = list(SeoArticle.objects.filter(slug=slug).order_by("locale"))
        if not rows:
            continue
        uz = next((r for r in rows if r.locale == "uz"), rows[0])
        locales_payload = {}
        seo_errors = 0
        seo_warnings = 0
        published_locales: list[str] = []
        for row in rows:
            v = build_summary(row)
            seo_errors += v["errors"]
            seo_warnings += v["warnings"]
            if is_article_live(row):
                published_locales.append(row.locale)
            locales_payload[row.locale] = {
                "id": str(row.id),
                "title": row.title,
                "status": row.status,
                "workflow_status": row.workflow_status,
                "ai_review_status": row.ai_review_status,
                "seo_errors": v["errors"],
                "seo_warnings": v["warnings"],
                "updated_at": row.updated_at,
                "published_at": row.published_at,
                "scheduled_publish_at": row.scheduled_publish_at,
            }
        present = set(locales_payload.keys())
        missing = [loc for loc in LOCALES if loc not in present]
        workflow_summary = ",".join(sorted({r.workflow_status for r in rows}))
        updated_at = max(r.updated_at for r in rows)
        groups.append(
            {
                "slug": slug,
                "category": uz.category,
                "title_primary": uz.title,
                "locales": locales_payload,
                "missing_locales": missing,
                "seo_errors": seo_errors,
                "seo_warnings": seo_warnings,
                "workflow_summary": workflow_summary,
                "updated_at": updated_at,
                "published_locales": sorted(published_locales),
            }
        )

    groups.sort(key=lambda g: g["updated_at"], reverse=True)
    page = max(1, page)
    page_size = min(100, max(1, page_size))
    start = (page - 1) * page_size
    sliced = groups[start : start + page_size]
    return {
        "count": len(groups),
        "page": page,
        "page_size": page_size,
        "results": sliced,
    }