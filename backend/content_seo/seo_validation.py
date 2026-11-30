from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Literal
from urllib.parse import urlparse

from django.utils import timezone

from ai.models import Hairstyle
from content_seo.models import SeoArticle

Severity = Literal["error", "warning", "recommendation", "not_checked"]
CheckKind = Literal["error", "warning", "recommendation", "not_checked"]

_H1_RE = re.compile(r"^#\s+.+", re.MULTILINE)
_HEADING_RE = re.compile(r"^(#{1,6})\s+.+", re.MULTILINE)
_IMG_RE = re.compile(r"!\[([^\]]*)\]\([^)]+\)")
_LINK_RE = re.compile(r"\[([^\]]*)\]\(([^)]+)\)")


@dataclass(frozen=True)
class SeoCheck:
    code: str
    kind: CheckKind
    message: str
    section: str = ""
    excerpt: str = ""


def _is_published_locally(article: SeoArticle) -> bool:
    return (
        article.status == SeoArticle.Status.PUBLISHED
        and article.published_at is not None
        and article.published_at <= timezone.now()
    )


def validate_seo_article(article: SeoArticle) -> list[SeoCheck]:
    checks: list[SeoCheck] = []
    content = article.content or ""

    title = (article.seo_title or article.title or "").strip()
    if not title:
        checks.append(
            SeoCheck("missing_title", "error", "SEO title yoki sarlavha bo'sh.", section="metadata")
        )
    elif len(title) > 200:
        checks.append(
            SeoCheck(
                "title_too_long",
                "warning",
                "SEO title 200 belgidan uzun.",
                section="metadata",
                excerpt=title[:80],
            )
        )

    meta = (article.meta_description or "").strip()
    if not meta:
        checks.append(
            SeoCheck("missing_meta", "error", "Meta description yo'q.", section="metadata")
        )
    elif len(meta) > 320:
        checks.append(
            SeoCheck("meta_too_long", "warning", "Meta description 320 belgidan uzun.", section="metadata")
        )

    h1s = _H1_RE.findall(content)
    if not h1s:
        checks.append(
            SeoCheck(
                "missing_h1",
                "warning",
                "Kontentda markdown H1 (# ...) topilmadi (sahifa title alohida H1).",
                section="body",
            )
        )
    elif len(h1s) > 1:
        checks.append(
            SeoCheck(
                "multiple_h1",
                "warning",
                "Bir nechta H1 — bitta qoldirish tavsiya etiladi.",
                section="body",
            )
        )

    prev_level = 0
    for match in _HEADING_RE.finditer(content):
        level = len(match.group(1))
        if prev_level and level > prev_level + 1:
            checks.append(
                SeoCheck(
                    "heading_skip",
                    "warning",
                    "Sarlavha darajasi o'tkazib yuborilgan (masalan H2 dan H4 ga).",
                    section="body",
                    excerpt=match.group(0)[:60],
                )
            )
            break
        prev_level = level

    for img in _IMG_RE.finditer(content):
        alt = (img.group(1) or "").strip()
        if not alt:
            checks.append(
                SeoCheck(
                    "missing_image_alt",
                    "error",
                    "Rasm ALT matni bo'sh.",
                    section="body",
                    excerpt=img.group(0)[:80],
                )
            )

    if not (article.cover_alt or "").strip() and (article.cover_image_path or "").strip():
        checks.append(
            SeoCheck("missing_cover_alt", "error", "Hero rasm uchun ALT matn yo'q.", section="cover")
        )

    cta = (article.conversion_cta_href or "").strip()
    if not cta:
        checks.append(
            SeoCheck("missing_cta", "warning", "CTA havolasi belgilanmagan.", section="cta")
        )
    elif cta.startswith("http"):
        host = urlparse(cta).netloc.lower()
        if host and "mysaloon" not in host:
            checks.append(
                SeoCheck(
                    "external_cta",
                    "warning",
                    "CTA tashqi domenga yo'naltirilgan — tekshiring.",
                    section="cta",
                    excerpt=cta[:120],
                )
            )

    slug = (article.slug or "").strip()
    if not slug:
        checks.append(SeoCheck("missing_slug", "error", "Slug bo'sh.", section="metadata"))

    dup = (
        SeoArticle.objects.filter(slug=slug, locale=article.locale)
        .exclude(pk=article.pk)
        .exists()
    )
    if dup:
        checks.append(
            SeoCheck("duplicate_slug_locale", "error", "Slug+locale juftligi takrorlanmoqda.", section="metadata")
        )

    for rel_slug in article.related_slugs or []:
        if not (rel_slug or "").strip():
            continue
        sibling = SeoArticle.objects.filter(slug=rel_slug, locale=article.locale).first()
        if sibling is None:
            checks.append(
                SeoCheck(
                    "broken_related_article",
                    "warning",
                    f"Bog'liq maqola topilmadi: {rel_slug}",
                    section="relations",
                )
            )
        elif not _is_published_locally(sibling) and article.status == SeoArticle.Status.PUBLISHED:
            checks.append(
                SeoCheck(
                    "related_article_unpublished",
                    "warning",
                    f"Bog'liq maqola hali nashr qilinmagan: {rel_slug}",
                    section="relations",
                )
            )

    for style_id in article.related_style_ids or []:
        if not (style_id or "").strip():
            continue
        if not Hairstyle.objects.filter(style_id=style_id).exists():
            checks.append(
                SeoCheck(
                    "invalid_hairstyle",
                    "error",
                    f"Katalogda bo'lmagan hairstyle id: {style_id}",
                    section="relations",
                )
            )

    category_required_sources = article.category == "hair-advisor"
    sources = article.sources or []
    if category_required_sources and not sources:
        checks.append(
            SeoCheck(
                "missing_sources",
                "warning",
                "Hair Advisor maqolasi uchun manbalar ro'yxati tavsiya etiladi.",
                section="references",
            )
        )

    if article.status == SeoArticle.Status.PUBLISHED and article.workflow_status == SeoArticle.WorkflowStatus.DRAFT:
        checks.append(
            SeoCheck(
                "draft_workflow_leak",
                "warning",
                "Nashr qilingan, lekin workflow hali draft.",
                section="workflow",
            )
        )

    if article.status == SeoArticle.Status.DRAFT and _is_published_locally(article):
        checks.append(
            SeoCheck("invalid_publication_state", "error", "Status va published_at nomuvofiq.", section="workflow")
        )

    published_siblings = SeoArticle.objects.filter(slug=slug).exclude(pk=article.pk)
    for sib in published_siblings:
        if _is_published_locally(sib) and article.locale != sib.locale:
            # hreflang eligible when both published — informational
            continue
    missing_hreflang_locales = []
    if _is_published_locally(article):
        for loc in ("uz", "ru", "en"):
            if loc == article.locale:
                continue
            peer = SeoArticle.objects.filter(slug=slug, locale=loc).first()
            if peer and not _is_published_locally(peer):
                missing_hreflang_locales.append(loc)
        if missing_hreflang_locales:
            checks.append(
                SeoCheck(
                    "missing_hreflang",
                    "recommendation",
                    f"Boshqa tillar hali nashr qilinmagan: {', '.join(missing_hreflang_locales)}",
                    section="locale",
                )
            )

    checks.append(
        SeoCheck(
            "structured_data",
            "not_checked",
            "JSON-LD strukturasi avtomatik tekshirilmadi (frontend generator).",
            section="metadata",
        )
    )
    for link in _LINK_RE.finditer(content):
        href = (link.group(2) or "").strip()
        if href.startswith("/") and ".." in href:
            checks.append(
                SeoCheck(
                    "suspicious_internal_link",
                    "warning",
                    "Ichki havolada '..' bor.",
                    section="body",
                    excerpt=href[:80],
                )
            )

    return checks


def seo_validation_summary(article: SeoArticle) -> dict:
    from content_seo.services.seo_validation_service import build_summary

    return build_summary(article)