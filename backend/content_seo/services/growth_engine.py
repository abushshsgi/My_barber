from __future__ import annotations

import hashlib
import re
from collections import Counter
from difflib import SequenceMatcher
from typing import Any
from urllib.parse import urlparse

from django.utils import timezone

from content_seo.keyword_clusters import TOPIC_CLUSTERS, cluster_for_slug, cluster_keywords
from content_seo.models import SeoArticle
from content_seo.seo_validation import _LINK_RE, validate_seo_article
from content_seo.services.seo_validation_service import build_summary

_WORD_RE = re.compile(r"[\w']+", re.UNICODE)
_BLOG_PREFIX = "/blog/"


def _normalize_plain(text: str) -> str:
    return " ".join(_WORD_RE.findall((text or "").lower()))


def content_fingerprint(text: str) -> str:
    normalized = _normalize_plain(text)
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()[:32]


def compute_readiness_score(article: SeoArticle) -> dict[str, Any]:
    summary = build_summary(article)
    checks = summary.get("checks") or []
    errors = int(summary.get("errors") or 0)
    warnings = int(summary.get("warnings") or 0)

    score = 100
    score -= errors * 12
    score -= warnings * 4
    score = max(0, min(100, score))

    workflow_bonus = 0
    if article.workflow_status == SeoArticle.WorkflowStatus.APPROVED:
        workflow_bonus += 5
    if article.approved_at:
        workflow_bonus += 3
    if article.status == SeoArticle.Status.PUBLISHED:
        workflow_bonus += 2
    score = min(100, score + workflow_bonus)

    cluster = cluster_for_slug(article.slug)
    locale_keywords = cluster_keywords(cluster, article.locale) if cluster else ()
    title_blob = f"{article.title} {article.seo_title} {article.meta_description}".lower()
    keyword_hits = sum(1 for kw in locale_keywords if kw.lower() in title_blob or kw.lower() in (article.content or "").lower())

    breakdown = {
        "validation_errors": errors,
        "validation_warnings": warnings,
        "workflow_status": article.workflow_status,
        "has_approval": bool(article.approved_at),
        "keyword_coverage": keyword_hits,
        "keyword_targets": len(locale_keywords),
        "topic_cluster": cluster.key if cluster else None,
    }
    publish_ready = (
        errors == 0
        and article.workflow_status
        in (
            SeoArticle.WorkflowStatus.APPROVED,
            SeoArticle.WorkflowStatus.SCHEDULED,
        )
        and bool(article.approved_at)
    )
    return {
        "readiness_score": score,
        "publish_ready": publish_ready,
        "breakdown": breakdown,
        "validation": summary,
    }


def duplicate_content_candidates(article: SeoArticle, *, limit: int = 5) -> list[dict[str, Any]]:
    fp = content_fingerprint(article.content)
    candidates: list[dict[str, Any]] = []
    peers = SeoArticle.objects.exclude(pk=article.pk).only("id", "slug", "locale", "title", "content", "status")
    for peer in peers:
        if not (peer.content or "").strip():
            continue
        peer_fp = content_fingerprint(peer.content)
        if peer_fp == fp:
            candidates.append(
                {
                    "article_id": str(peer.id),
                    "slug": peer.slug,
                    "locale": peer.locale,
                    "similarity": 1.0,
                    "reason": "identical_fingerprint",
                }
            )
            continue
        ratio = SequenceMatcher(None, _normalize_plain(article.content), _normalize_plain(peer.content)).ratio()
        if ratio >= 0.72:
            candidates.append(
                {
                    "article_id": str(peer.id),
                    "slug": peer.slug,
                    "locale": peer.locale,
                    "similarity": round(ratio, 3),
                    "reason": "high_text_similarity",
                }
            )
    candidates.sort(key=lambda row: row["similarity"], reverse=True)
    return candidates[:limit]


def recommend_internal_links(article: SeoArticle, *, limit: int = 6) -> list[dict[str, str]]:
    cluster = cluster_for_slug(article.slug)
    published = (
        SeoArticle.objects.filter(status=SeoArticle.Status.PUBLISHED, locale=article.locale)
        .exclude(pk=article.pk)
        .order_by("-homepage_rank", "-published_at")[:80]
    )
    existing_slugs = set(article.related_slugs or [])
    content_lower = (article.content or "").lower()
    recs: list[dict[str, str]] = []

    for slug in cluster.primary_slugs if cluster else ():
        if slug == article.slug:
            continue
        if slug in existing_slugs or slug in content_lower:
            continue
        peer = published.filter(slug=slug).first()
        if peer:
            recs.append({"slug": slug, "anchor": peer.title[:80], "reason": "topic_cluster_primary"})

    for peer in published:
        if len(recs) >= limit:
            break
        if peer.slug == article.slug or peer.slug in existing_slugs:
            continue
        if peer.slug in content_lower:
            continue
        if cluster and peer.category and peer.category == article.category:
            recs.append({"slug": peer.slug, "anchor": peer.title[:80], "reason": "same_category"})
        elif peer.is_featured:
            recs.append({"slug": peer.slug, "anchor": peer.title[:80], "reason": "featured"})

    return recs[:limit]


def scan_internal_links(article: SeoArticle) -> list[dict[str, str]]:
    issues: list[dict[str, str]] = []
    content = article.content or ""
    for match in _LINK_RE.finditer(content):
        href = (match.group(2) or "").strip()
        if href.startswith("http"):
            host = urlparse(href).netloc.lower()
            if host and "mysaloon" not in host:
                continue
            path = urlparse(href).path
        elif href.startswith("/"):
            path = href.split("?", 1)[0]
        else:
            continue
        if not path.startswith(_BLOG_PREFIX):
            if path.startswith("/ai-style") or path.startswith("/explore"):
                continue
            if path.startswith("/"):
                issues.append({"href": href, "code": "non_blog_internal", "message": "Ichki havola blogdan tashqari — tekshiring."})
            continue
        slug = path[len(_BLOG_PREFIX) :].strip("/").split("/", 1)[0]
        if not slug:
            issues.append({"href": href, "code": "empty_blog_slug", "message": "Blog slug bo'sh."})
            continue
        peer = SeoArticle.objects.filter(slug=slug, locale=article.locale).first()
        if peer is None:
            issues.append({"href": href, "code": "broken_internal_link", "message": f"Maqola topilmadi: {slug}"})
        elif peer.status != SeoArticle.Status.PUBLISHED or not peer.published_at:
            issues.append({"href": href, "code": "unpublished_target", "message": f"Maqola nashr qilinmagan: {slug}"})
    return issues


def validate_trilingual_metadata(slug: str) -> dict[str, Any]:
    rows = {row.locale: row for row in SeoArticle.objects.filter(slug=slug)}
    locales = ("uz", "ru", "en")
    meta: dict[str, Any] = {"slug": slug, "locales": {}, "issues": []}
    for loc in locales:
        article = rows.get(loc)
        if article is None:
            meta["issues"].append({"locale": loc, "code": "missing_locale", "message": f"{loc} versiyasi yo'q."})
            continue
        missing = []
        if not (article.seo_title or article.title or "").strip():
            missing.append("title")
        if not (article.meta_description or "").strip():
            missing.append("meta_description")
        meta["locales"][loc] = {
            "status": article.status,
            "workflow_status": article.workflow_status,
            "missing_fields": missing,
        }
        if missing:
            meta["issues"].append(
                {"locale": loc, "code": "incomplete_metadata", "message": f"Yetishmaydi: {', '.join(missing)}"}
            )
    return meta


def publishing_queue(*, limit: int = 30) -> list[dict[str, Any]]:
    drafts = (
        SeoArticle.objects.filter(status=SeoArticle.Status.DRAFT)
        .exclude(workflow_status=SeoArticle.WorkflowStatus.ARCHIVED)
        .order_by("-updated_at")[:200]
    )
    queue: list[dict[str, Any]] = []
    for article in drafts:
        readiness = compute_readiness_score(article)
        cluster = cluster_for_slug(article.slug)
        priority = cluster.priority if cluster else 50
        if readiness["publish_ready"]:
            priority -= 20
        priority -= min(10, int(readiness["readiness_score"] / 10))
        queue.append(
            {
                "article_id": str(article.id),
                "slug": article.slug,
                "locale": article.locale,
                "title": article.title,
                "workflow_status": article.workflow_status,
                "readiness_score": readiness["readiness_score"],
                "publish_ready": readiness["publish_ready"],
                "topic_cluster": cluster.key if cluster else None,
                "priority_rank": priority,
                "scheduled_publish_at": article.scheduled_publish_at.isoformat()
                if article.scheduled_publish_at
                else None,
            }
        )
    queue.sort(key=lambda row: (row["priority_rank"], -row["readiness_score"]))
    return queue[:limit]


def content_performance_rows(*, lookback_days: int = 28) -> list[dict[str, Any]]:
    from content_seo.services.article_analytics import first_party_article_stats

    stats = {}
    for row in first_party_article_stats(lookback_days=lookback_days):
        stats[str(row.get("article_id") or row.get("article__id") or "")] = row
    rows: list[dict[str, Any]] = []
    for article in SeoArticle.objects.filter(status=SeoArticle.Status.PUBLISHED):
        aid = str(article.id)
        block = stats.get(aid, {})
        readiness = compute_readiness_score(article)
        rows.append(
            {
                "article_id": aid,
                "slug": article.slug,
                "locale": article.locale,
                "title": article.title,
                "views": int(block.get("page_views") or block.get("views") or 0),
                "visitors": int(block.get("unique_visitors") or block.get("visitors") or 0),
                "helpful": int(block.get("helpful_votes") or block.get("helpful") or 0),
                "bookmarks": int(block.get("bookmarks") or 0),
                "readiness_score": readiness["readiness_score"],
            }
        )
    rows.sort(key=lambda r: (r["views"], r["readiness_score"]), reverse=True)
    return rows


def site_indexability_audit() -> dict[str, Any]:
    from content_seo.rss import build_rss_xml
    from content_seo.selectors.public_articles import published_queryset

    published = list(published_queryset().values_list("slug", "locale"))
    pub_set = {(s, l) for s, l in published}
    rss_xml = build_rss_xml(locale="uz")
    rss_slugs = set(re.findall(r"/blog/([a-z0-9-]+)", rss_xml or ""))

    missing_in_rss = []
    for slug, locale in pub_set:
        if locale == "uz" and slug not in rss_slugs:
            missing_in_rss.append({"slug": slug, "locale": locale})

    redirect_checks = []
    for path in ("/blog", "/blog/rss.xml", "/sitemap.xml"):
        redirect_checks.append({"path": path, "note": "validate via HTTP in deploy smoke — not probed here"})

    return {
        "published_count": len(pub_set),
        "rss_item_slugs_uz": len(rss_slugs),
        "missing_from_rss_uz": missing_in_rss[:20],
        "redirect_checks": redirect_checks,
        "checked_at": timezone.now().isoformat(),
    }


def editorial_quality_gate(article: SeoArticle) -> dict[str, Any]:
    """Human approval still required — this only scores automated gates."""
    validation_checks = validate_seo_article(article)
    errors = [c for c in validation_checks if c.kind == "error"]
    word_count = len(_normalize_plain(article.content).split())
    thin = word_count < 280
    return {
        "automated_pass": len(errors) == 0 and not thin,
        "word_count": word_count,
        "thin_content": thin,
        "error_codes": [c.code for c in errors],
        "requires_human_approval": True,
    }


def growth_overview() -> dict[str, Any]:
    status_counts = Counter(SeoArticle.objects.values_list("workflow_status", flat=True))
    return {
        "workflow_counts": dict(status_counts),
        "topic_clusters": [c.key for c in TOPIC_CLUSTERS],
        "publishing_queue_size": SeoArticle.objects.filter(
            status=SeoArticle.Status.DRAFT,
            workflow_status__in=(
                SeoArticle.WorkflowStatus.APPROVED,
                SeoArticle.WorkflowStatus.IN_REVIEW,
                SeoArticle.WorkflowStatus.SCHEDULED,
            ),
        ).count(),
        "site_audit": site_indexability_audit(),
    }