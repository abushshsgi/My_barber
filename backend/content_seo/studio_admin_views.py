from __future__ import annotations

from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from accounts.content_roles import CONTENT_EDIT, CONTENT_PUBLISH, CONTENT_VIEW
from accounts.permissions import IsAdmin
from ai.views import UnthrottledAPIView
from content_seo.audit import record_content_audit
from content_seo.editorial_categories import EDITORIAL_CATEGORY_CHOICES
from content_seo.models import ContentEditorialAuthor, ContentNewsletterSignup, SeoArticle
from content_seo.permissions import RequireContentCapability


def _admin_id(request) -> int | None:
    admin = getattr(request, "user", None)
    return getattr(admin, "admin_id", None) or getattr(admin, "id", None)


class AdminContentAuthorsListView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW

    def get(self, request):
        rows = ContentEditorialAuthor.objects.order_by("display_name")
        data = [
            {
                "id": str(row.id),
                "slug": row.slug,
                "display_name": row.display_name,
                "bio": row.bio,
                "role": row.role,
                "locale": row.locale,
                "avatar_path": row.avatar_path,
                "is_active": row.is_active,
            }
            for row in rows
        ]
        return Response(data)

    def post(self, request):
        assert request.user  # IsAdmin
        from content_seo.authz import assert_content_capability

        assert_content_capability(request, CONTENT_EDIT)
        slug = (request.data.get("slug") or "").strip()
        name = (request.data.get("display_name") or "").strip()
        if not slug or not name:
            raise ValidationError("slug and display_name required.")
        author = ContentEditorialAuthor.objects.create(
            slug=slug,
            display_name=name,
            bio=(request.data.get("bio") or "").strip(),
            role=(request.data.get("role") or "").strip(),
            locale=(request.data.get("locale") or "").strip(),
            avatar_path=(request.data.get("avatar_path") or "").strip(),
            is_active=bool(request.data.get("is_active", True)),
        )
        record_content_audit(request, "author_create", str(author.id), author.slug)
        return Response({"id": str(author.id), "slug": author.slug}, status=status.HTTP_201_CREATED)


class AdminContentAuthorDetailView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW

    def get(self, request, author_id: str):
        author = self.get_object(author_id)
        return Response(
            {
                "id": str(author.id),
                "slug": author.slug,
                "display_name": author.display_name,
                "bio": author.bio,
                "role": author.role,
                "locale": author.locale,
                "avatar_path": author.avatar_path,
                "is_active": author.is_active,
            }
        )

    def get_object(self, author_id: str) -> ContentEditorialAuthor:
        try:
            return ContentEditorialAuthor.objects.get(pk=author_id)
        except ContentEditorialAuthor.DoesNotExist as exc:
            raise NotFound() from exc

    def patch(self, request, author_id: str):
        from content_seo.authz import assert_content_capability

        assert_content_capability(request, CONTENT_EDIT)
        author = self.get_object(author_id)
        for field in ("display_name", "bio", "role", "locale", "avatar_path", "is_active"):
            if field in request.data:
                setattr(author, field, request.data[field])
        author.save()
        return Response({"ok": True})


class AdminContentNewsletterListView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW

    def get(self, request):
        include_unsub = request.query_params.get("include_unsubscribed") == "1"
        qs = ContentNewsletterSignup.objects.order_by("-created_at")
        if not include_unsub:
            qs = qs.filter(unsubscribed_at__isnull=True)
        page = max(1, int(request.query_params.get("page") or 1))
        page_size = min(100, max(1, int(request.query_params.get("page_size") or 50)))
        offset = (page - 1) * page_size
        total = qs.count()
        rows = qs[offset : offset + page_size]
        return Response(
            {
                "count": total,
                "page": page,
                "page_size": page_size,
                "results": [
                    {
                        "id": str(row.id),
                        "email": row.email,
                        "locale": row.locale,
                        "source_path": row.source_path,
                        "consent_text": row.consent_text,
                        "created_at": row.created_at.isoformat(),
                        "unsubscribed_at": row.unsubscribed_at.isoformat() if row.unsubscribed_at else None,
                    }
                    for row in rows
                ],
            }
        )


class AdminContentFeaturedListView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW

    def get(self, request):
        locale = (request.query_params.get("locale") or "").strip()
        qs = SeoArticle.objects.filter(is_featured=True)
        if locale:
            qs = qs.filter(locale=locale)
        qs = qs.order_by("-homepage_rank", "-updated_at")[:100]
        return Response(
            [
                {
                    "id": str(row.id),
                    "slug": row.slug,
                    "locale": row.locale,
                    "title": row.title,
                    "homepage_rank": row.homepage_rank,
                    "status": row.status,
                    "workflow_status": row.workflow_status,
                }
                for row in qs
            ]
        )


class AdminContentFeaturedPatchView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_PUBLISH

    def post(self, request):
        article_id = request.data.get("article_id")
        if not article_id:
            raise ValidationError("article_id required.")
        try:
            article = SeoArticle.objects.get(pk=article_id)
        except SeoArticle.DoesNotExist as exc:
            raise NotFound() from exc
        if "is_featured" in request.data:
            article.is_featured = bool(request.data["is_featured"])
        if "homepage_rank" in request.data:
            article.homepage_rank = max(0, min(32767, int(request.data["homepage_rank"])))
        article.save(update_fields=["is_featured", "homepage_rank", "updated_at"])
        record_content_audit(
            request,
            "homepage_featured",
            str(article.id),
            article.slug,
            after={"is_featured": article.is_featured, "homepage_rank": article.homepage_rank},
        )
        return Response(
            {
                "id": str(article.id),
                "is_featured": article.is_featured,
                "homepage_rank": article.homepage_rank,
            }
        )


class AdminContentCategoriesListView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW

    def get(self, request):
        return Response([{"slug": slug, "label": label} for slug, label in EDITORIAL_CATEGORY_CHOICES])