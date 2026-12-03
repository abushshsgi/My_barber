from __future__ import annotations

import re

from django.db import transaction
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from ai.views import UnthrottledAPIView
from content_seo.models import (
    ContentNewsletterSignup,
    SeoArticle,
    SeoArticleBookmark,
    SeoArticleEngagement,
)
from content_seo.selectors.public_articles import published_queryset
from content_seo.services.article_analytics import record_article_view

_VISITOR_RE = re.compile(r"^[a-zA-Z0-9_-]{8,64}$")


def _visitor_key(request) -> str:
    raw = (request.data.get("visitor_key") or request.query_params.get("visitor_key") or "").strip()
    if not _VISITOR_RE.match(raw):
        raise ValidationError({"visitor_key": "8–64 alphanumeric/underscore/dash required."})
    return raw


def _published_article(slug: str, locale: str) -> SeoArticle:
    try:
        return published_queryset().get(slug=slug, locale=locale)
    except SeoArticle.DoesNotExist as exc:
        raise NotFound() from exc


class SeoArticleViewBeaconView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def post(self, request, slug: str):
        locale = (request.data.get("locale") or request.query_params.get("locale") or "uz").strip()
        article = _published_article(slug, locale)
        visitor_key = _visitor_key(request)
        counted = record_article_view(article=article, visitor_key=visitor_key)
        return Response({"ok": True, "counted": counted})


class SeoArticleFeedbackView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def post(self, request, slug: str):
        locale = (request.data.get("locale") or request.query_params.get("locale") or "uz").strip()
        article = _published_article(slug, locale)
        visitor_key = _visitor_key(request)
        feedback = (request.data.get("feedback") or "").strip()
        if feedback not in (
            SeoArticleEngagement.FeedbackKind.HELPFUL,
            SeoArticleEngagement.FeedbackKind.NOT_HELPFUL,
        ):
            raise ValidationError({"feedback": "helpful or not_helpful required."})
        comment = (request.data.get("comment") or "").strip()[:500]
        user = request.user if getattr(request, "user", None) and request.user.is_authenticated else None
        with transaction.atomic():
            SeoArticleEngagement.objects.update_or_create(
                article=article,
                visitor_key=visitor_key,
                defaults={"feedback": feedback, "comment": comment, "user": user},
            )
        return Response({"ok": True, "feedback": feedback})


class SeoArticleBookmarkView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def get(self, request, slug: str):
        locale = (request.query_params.get("locale") or "uz").strip()
        article = _published_article(slug, locale)
        visitor_key = _visitor_key(request)
        saved = SeoArticleBookmark.objects.filter(article=article, visitor_key=visitor_key).exists()
        return Response({"saved": saved})

    def post(self, request, slug: str):
        locale = (request.data.get("locale") or request.query_params.get("locale") or "uz").strip()
        article = _published_article(slug, locale)
        visitor_key = _visitor_key(request)
        user = request.user if getattr(request, "user", None) and request.user.is_authenticated else None
        SeoArticleBookmark.objects.get_or_create(
            article=article,
            visitor_key=visitor_key,
            defaults={"user": user},
        )
        return Response({"saved": True}, status=status.HTTP_201_CREATED)

    def delete(self, request, slug: str):
        locale = (request.query_params.get("locale") or "uz").strip()
        article = _published_article(slug, locale)
        visitor_key = _visitor_key(request)
        SeoArticleBookmark.objects.filter(article=article, visitor_key=visitor_key).delete()
        return Response({"saved": False})


class ContentNewsletterSubscribeView(UnthrottledAPIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        if not email or "@" not in email:
            raise ValidationError({"email": "Valid email required."})
        locale = (request.data.get("locale") or "uz").strip()
        consent_text = (request.data.get("consent_text") or "").strip()[:240]
        source_path = (request.data.get("source_path") or "/blog").strip()[:255]
        visitor_key = (request.data.get("visitor_key") or "").strip()[:64]
        signup, created = ContentNewsletterSignup.objects.get_or_create(
            email=email,
            defaults={
                "locale": locale,
                "consent_text": consent_text,
                "source_path": source_path,
                "visitor_key": visitor_key,
            },
        )
        if not created and signup.unsubscribed_at is not None:
            signup.unsubscribed_at = None
            signup.locale = locale
            signup.consent_text = consent_text or signup.consent_text
            signup.save(update_fields=["unsubscribed_at", "locale", "consent_text"])
        return Response(
            {"ok": True, "created": created},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )