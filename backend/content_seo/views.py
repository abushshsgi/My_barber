from django.conf import settings
from django.core.cache import cache
from django.utils import timezone
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from ai.views import UnthrottledAPIView
from content_seo.models import ContentEditorialAuthor, SeoArticle
from content_seo.rss import build_rss_xml
from content_seo.selectors.public_articles import list_public_articles, public_author_detail, public_categories
from content_seo.serializers import SeoArticleCardSerializer, SeoArticleSerializer


def _published():
    from content_seo.selectors.public_articles import published_queryset

    return published_queryset()


class SeoArticleListView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def get(self, request):
        locale = (request.query_params.get("locale") or "uz").strip()
        category = (request.query_params.get("category") or "").strip()
        author_slug = (request.query_params.get("author") or "").strip()
        q = (request.query_params.get("q") or "").strip()
        featured = request.query_params.get("featured") == "1"
        raw_page = request.query_params.get("page")
        page_size = int(request.query_params.get("page_size") or 24)

        if raw_page is None and not q and not category and not author_slug and not featured:
            cache_key = f"content:blog:list:{locale}:v1"
            cached = cache.get(cache_key)
            if cached is not None:
                return Response(cached)
            qs = _published().filter(locale=locale).order_by(
                "-homepage_rank", "-published_at", "-updated_at"
            )[:200]
            data = SeoArticleCardSerializer(qs, many=True, context={"request": request}).data
            cache.set(cache_key, data, timeout=45)
            return Response(data)

        page = int(raw_page or 1)
        payload = list_public_articles(
            locale=locale,
            category=category,
            author_slug=author_slug,
            q=q,
            featured_only=featured,
            page=page,
            page_size=page_size,
        )
        serializer = SeoArticleCardSerializer(
            payload["results"], many=True, context={"request": request}
        )
        return Response({**payload, "results": serializer.data})


class SeoArticleDetailView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def get(self, request, slug: str):
        locale = (request.query_params.get("locale") or "uz").strip()
        preview = (
            request.query_params.get("preview") == "1"
            and getattr(settings, "CONTENT_DRAFT_PREVIEW", False)
        )
        try:
            if preview:
                article = SeoArticle.objects.get(slug=slug, locale=locale)
            else:
                article = _published().get(slug=slug, locale=locale)
        except SeoArticle.DoesNotExist as exc:
            raise NotFound() from exc
        data = SeoArticleSerializer(article, context={"request": request}).data
        return Response(data)


class SeoArticleCategoriesView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def get(self, request):
        locale = (request.query_params.get("locale") or "uz").strip()
        return Response(public_categories(locale))


class ContentEditorialAuthorListView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def get(self, request):
        qs = ContentEditorialAuthor.objects.filter(is_active=True).order_by("display_name")
        data = [
            {
                "slug": row.slug,
                "display_name": row.display_name,
                "bio": row.bio,
                "role": row.role,
                "locale": row.locale,
            }
            for row in qs
        ]
        return Response(data)


class ContentEditorialAuthorDetailView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def get(self, request, slug: str):
        author = public_author_detail(slug)
        if not author:
            raise NotFound()
        locale = (request.query_params.get("locale") or author.locale or "uz").strip()
        articles = list_public_articles(locale=locale, author_slug=slug, page=1, page_size=24)
        serializer = SeoArticleCardSerializer(
            articles["results"], many=True, context={"request": request}
        )
        return Response(
            {
                "slug": author.slug,
                "display_name": author.display_name,
                "bio": author.bio,
                "role": author.role,
                "locale": author.locale,
                "articles": serializer.data,
                "article_count": articles["count"],
            }
        )


class ContentRssFeedView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def get(self, request):
        locale = (request.query_params.get("locale") or "uz").strip()
        origin = (getattr(settings, "PUBLIC_SITE_ORIGIN", None) or "https://mysaloon.uz").rstrip("/")
        body = build_rss_xml(locale=locale, site_origin=origin)
        from django.http import HttpResponse

        return HttpResponse(body, content_type="application/rss+xml; charset=utf-8")