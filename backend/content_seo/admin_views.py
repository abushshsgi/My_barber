from __future__ import annotations

from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from accounts.content_roles import (
    CONTENT_EDIT,
    CONTENT_PUBLISH,
    CONTENT_REVIEW,
    CONTENT_SEO,
    CONTENT_TRANSLATE,
    CONTENT_VIEW,
)
from accounts.permissions import IsAdmin
from content_seo.authz import WORKFLOW_ACTION_CAPABILITIES, assert_content_capability
from content_seo.permissions import RequireContentCapability
from ai.views import UnthrottledAPIView
from content_seo.admin_serializers import (
    AdminSeoArticleGroupSerializer,
    AdminSeoArticleRevisionSerializer,
    AdminSeoArticleSerializer,
    AdminSeoArticleWriteSerializer,
    AdminSeoValidationRunSerializer,
)
from content_seo.audit import record_content_audit
from content_seo.models import SeoArticle, SeoArticleRevision
from content_seo.selectors.article_groups import article_groups_list
from content_seo.selectors.content_overview import content_overview_metrics
from content_seo.serializers import SeoArticleSerializer
from content_seo.services.article_service import (
    ArticleConflictError,
    PublicationValidationError,
    apply_workflow_action,
    create_article_locale,
    duplicate_article,
    publish_article,
    unpublish_article,
    update_article,
)
from content_seo.services.revision_service import restore_revision
from content_seo.services.seo_validation_service import (
    build_summary,
    latest_run_for_article,
    persist_validation_run,
)
from content_seo.services.snapshot import article_snapshot


def _admin_id(request) -> int | None:
    admin = getattr(request, "user", None)
    return getattr(admin, "admin_id", None) or getattr(admin, "id", None)


class AdminContentOverviewView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW

    def get(self, request):
        return Response(content_overview_metrics())


class AdminContentArticleGroupListView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW

    def get(self, request):
        data = article_groups_list(
            search=(request.query_params.get("search") or "").strip(),
            category=(request.query_params.get("category") or "").strip(),
            locale=(request.query_params.get("locale") or "").strip(),
            status_filter=(request.query_params.get("status") or "").strip(),
            workflow=(request.query_params.get("workflow") or "").strip(),
            page=int(request.query_params.get("page") or 1),
            page_size=int(request.query_params.get("page_size") or 25),
        )
        serializer = AdminSeoArticleGroupSerializer(data["results"], many=True)
        return Response({**data, "results": serializer.data})


class AdminContentArticleDetailView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def get_object(self, article_id: str) -> SeoArticle:
        try:
            return SeoArticle.objects.get(pk=article_id)
        except SeoArticle.DoesNotExist as exc:
            raise NotFound() from exc

    def get(self, request, article_id: str):
        assert_content_capability(request, CONTENT_VIEW)
        article = self.get_object(article_id)
        return Response(AdminSeoArticleSerializer(article, context={"request": request}).data)

    def patch(self, request, article_id: str):
        assert_content_capability(request, CONTENT_EDIT)
        article = self.get_object(article_id)
        write = AdminSeoArticleWriteSerializer(article, data=request.data, partial=True)
        write.is_valid(raise_exception=True)
        before = article_snapshot(article)
        data = dict(write.validated_data)
        expected = data.pop("expected_revision", None)
        try:
            article = update_article(
                article,
                data,
                expected_revision=expected,
                admin_id=_admin_id(request),
            )
        except ArticleConflictError as exc:
            return Response(
                {"detail": "Mazmun boshqa admin tomonidan yangilangan.", "current_revision": exc.current_revision},
                status=status.HTTP_409_CONFLICT,
            )
        record_content_audit(
            request,
            "content_article_update",
            str(article.id),
            f"{article.slug}:{article.locale}",
            before=before,
            after=article_snapshot(article),
        )
        return Response(AdminSeoArticleSerializer(article, context={"request": request}).data)


class AdminContentArticleCreateView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_EDIT

    def post(self, request):
        write = AdminSeoArticleWriteSerializer(data=request.data)
        write.is_valid(raise_exception=True)
        data = dict(write.validated_data)
        data.pop("expected_revision", None)
        article = create_article_locale(data)
        record_content_audit(
            request,
            "content_article_create",
            str(article.id),
            f"{article.slug}:{article.locale}",
            after=article_snapshot(article),
        )
        return Response(
            AdminSeoArticleSerializer(article, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class AdminContentArticleWorkflowView(UnthrottledAPIView):
    permission_classes = [IsAdmin]

    def post(self, request, article_id: str):
        article = AdminContentArticleDetailView().get_object(article_id)
        before = article_snapshot(article)
        action = (request.data.get("action") or "").strip()
        cap = WORKFLOW_ACTION_CAPABILITIES.get(action, CONTENT_EDIT)
        assert_content_capability(request, cap)
        article = apply_workflow_action(article, action, request.data)
        record_content_audit(
            request,
            f"content_workflow_{action}",
            str(article.id),
            f"{article.slug}:{article.locale}",
            before=before,
            after=article_snapshot(article),
        )
        return Response(AdminSeoArticleSerializer(article, context={"request": request}).data)


class AdminContentArticlePublishView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_PUBLISH

    def post(self, request, article_id: str):
        article = AdminContentArticleDetailView().get_object(article_id)
        before = article_snapshot(article)
        try:
            article = publish_article(article)
        except PublicationValidationError as exc:
            return Response(
                {"detail": "SEO tekshiruvida xatolar bor.", "errors": exc.errors},
                status=status.HTTP_400_BAD_REQUEST,
            )
        record_content_audit(
            request,
            "content_article_publish",
            str(article.id),
            f"{article.slug}:{article.locale}",
            before=before,
            after=article_snapshot(article),
        )
        return Response(AdminSeoArticleSerializer(article, context={"request": request}).data)


class AdminContentArticleUnpublishView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_PUBLISH

    def post(self, request, article_id: str):
        article = AdminContentArticleDetailView().get_object(article_id)
        before = article_snapshot(article)
        article = unpublish_article(article)
        record_content_audit(
            request,
            "content_article_unpublish",
            str(article.id),
            f"{article.slug}:{article.locale}",
            before=before,
            after=article_snapshot(article),
        )
        return Response(AdminSeoArticleSerializer(article, context={"request": request}).data)


class AdminContentArticleDuplicateView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_TRANSLATE

    def post(self, request, article_id: str):
        article = AdminContentArticleDetailView().get_object(article_id)
        target_locale = (request.data.get("locale") or "").strip().lower() or article.locale
        clone = duplicate_article(article, target_locale)
        record_content_audit(
            request,
            "content_article_duplicate",
            str(clone.id),
            f"{clone.slug}:{clone.locale}",
            after=article_snapshot(clone),
        )
        return Response(
            AdminSeoArticleSerializer(clone, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class AdminContentArticleRevisionsView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW

    def get(self, request, article_id: str):
        article = AdminContentArticleDetailView().get_object(article_id)
        qs = article.revisions.all()[:50]
        return Response(AdminSeoArticleRevisionSerializer(qs, many=True).data)


class AdminContentArticleRevisionRestoreView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_EDIT

    def post(self, request, article_id: str, revision_id: str):
        article = AdminContentArticleDetailView().get_object(article_id)
        try:
            rev = SeoArticleRevision.objects.get(pk=revision_id, article=article)
        except SeoArticleRevision.DoesNotExist as exc:
            raise NotFound() from exc
        before = article_snapshot(article)
        article = restore_revision(article, rev, admin_id=_admin_id(request))
        record_content_audit(
            request,
            "content_article_restore_revision",
            str(article.id),
            f"{article.slug}:{article.locale}",
            before=before,
            after=article_snapshot(article),
        )
        return Response(AdminSeoArticleSerializer(article, context={"request": request}).data)


class AdminContentArticleSeoView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_SEO

    def get(self, request, article_id: str):
        article = AdminContentArticleDetailView().get_object(article_id)
        return Response(build_summary(article))


class AdminContentArticleSeoRunView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_SEO

    def post(self, request, article_id: str):
        article = AdminContentArticleDetailView().get_object(article_id)
        run = persist_validation_run(article)
        return Response(
            AdminSeoValidationRunSerializer(run).data,
            status=status.HTTP_201_CREATED,
        )


class AdminContentArticleSeoRunsListView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_SEO

    def get(self, request, article_id: str):
        article = AdminContentArticleDetailView().get_object(article_id)
        runs = article.seo_validation_runs.prefetch_related("issues").order_by("-created_at")[:20]
        return Response(AdminSeoValidationRunSerializer(runs, many=True).data)


class AdminContentArticlePreviewView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW

    def get(self, request, article_id: str):
        article = AdminContentArticleDetailView().get_object(article_id)
        data = SeoArticleSerializer(article, context={"request": request}).data
        data["is_admin_preview"] = True
        data["preview_note"] = "Admin preview — production'da CONTENT_DRAFT_PREVIEW yoqilmagan."
        return Response(data)


class AdminContentSlugLocalesView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_VIEW

    def get(self, request, slug: str):
        rows = SeoArticle.objects.filter(slug=slug).order_by("locale")
        if not rows:
            raise NotFound()
        return Response(
            AdminSeoArticleSerializer(rows, many=True, context={"request": request}).data
        )