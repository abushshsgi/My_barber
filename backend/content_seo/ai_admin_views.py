from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.response import Response

from accounts.content_roles import CONTENT_AI
from accounts.permissions import IsAdmin
from content_seo.permissions import RequireContentCapability
from ai.views import UnthrottledAPIView
from content_seo.admin_serializers import AdminContentAiJobSerializer
from content_seo.audit import record_content_audit
from content_seo.models import ContentAiJob, ContentAiReviewIssue, SeoArticle
from content_seo.services.content_ai_service import resolve_review_issue, run_editorial_review


class AdminContentAiReviewView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def post(self, request, article_id: str):
        try:
            article = SeoArticle.objects.get(pk=article_id)
        except SeoArticle.DoesNotExist as exc:
            raise NotFound() from exc
        admin = getattr(request, "user", None)
        admin_id = getattr(admin, "id", None)
        job = run_editorial_review(article, admin_id=admin_id)
        record_content_audit(
            request,
            "content_ai_editorial_review",
            str(article.id),
            f"{article.slug}:{article.locale}",
            after={"job_id": str(job.id), "operation": job.operation},
        )
        return Response(
            AdminContentAiJobSerializer(job).data,
            status=status.HTTP_201_CREATED,
        )


class AdminContentAiJobsListView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def get(self, request, article_id: str):
        try:
            article = SeoArticle.objects.get(pk=article_id)
        except SeoArticle.DoesNotExist as exc:
            raise NotFound() from exc
        qs = article.ai_jobs.prefetch_related("review_issues").order_by("-created_at")[:20]
        return Response(AdminContentAiJobSerializer(qs, many=True).data)


class AdminContentAiIssueActionView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def post(self, request, issue_id: str):
        try:
            issue = ContentAiReviewIssue.objects.select_related("job", "job__article").get(pk=issue_id)
        except ContentAiReviewIssue.DoesNotExist as exc:
            raise NotFound() from exc
        action = (request.data.get("action") or "").strip()
        admin = getattr(request, "user", None)
        issue = resolve_review_issue(issue, action=action, admin_id=getattr(admin, "id", None))
        record_content_audit(
            request,
            f"content_ai_issue_{action}",
            str(issue.job.article_id),
            issue.category,
            after={"issue_id": str(issue.id), "resolution": issue.resolution_status},
        )
        from content_seo.admin_serializers import AdminContentAiReviewIssueSerializer

        return Response(AdminContentAiReviewIssueSerializer(issue).data)