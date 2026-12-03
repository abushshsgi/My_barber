from __future__ import annotations

import html
from xml.etree.ElementTree import Element, SubElement, tostring

from django.utils import timezone
from django.utils.encoding import force_str

from content_seo.models import SeoArticle
from content_seo.public_content import public_field
from content_seo.selectors.public_articles import published_queryset


def _blog_path(article: SeoArticle) -> str:
    slug = article.slug
    if article.locale == "uz":
        return f"/blog/{slug}"
    return f"/{article.locale}/blog/{slug}"


def build_rss_xml(*, locale: str, site_origin: str, limit: int = 40) -> str:
    limit = min(max(limit, 1), 100)
    rows = list(
        published_queryset()
        .filter(locale=locale)
        .order_by("-published_at", "-updated_at")[:limit]
    )
    channel_title = {
        "uz": "MySaloon Blog",
        "ru": "Блог MySaloon",
        "en": "MySaloon Blog",
    }.get(locale, "MySaloon Blog")
    rss = Element("rss", version="2.0")
    channel = SubElement(rss, "channel")
    SubElement(channel, "title").text = channel_title
    SubElement(channel, "link").text = f"{site_origin}/blog" if locale == "uz" else f"{site_origin}/{locale}/blog"
    SubElement(channel, "description").text = "Published editorial articles from MySaloon."
    SubElement(channel, "language").text = locale
    SubElement(channel, "lastBuildDate").text = timezone.now().strftime("%a, %d %b %Y %H:%M:%S +0000")

    for article in rows:
        item = SubElement(channel, "item")
        title = public_field(article, "title") or article.title
        SubElement(item, "title").text = force_str(title)
        link = f"{site_origin}{_blog_path(article)}"
        SubElement(item, "link").text = link
        SubElement(item, "guid", isPermaLink="true").text = link
        excerpt = public_field(article, "excerpt") or ""
        SubElement(item, "description").text = html.escape(force_str(excerpt))
        if article.published_at:
            SubElement(item, "pubDate").text = article.published_at.strftime(
                "%a, %d %b %Y %H:%M:%S +0000"
            )
        author_name = public_field(article, "author") or "MySaloon"
        SubElement(item, "author").text = force_str(author_name)

    xml = tostring(rss, encoding="unicode")
    return f'<?xml version="1.0" encoding="UTF-8"?>{xml}'