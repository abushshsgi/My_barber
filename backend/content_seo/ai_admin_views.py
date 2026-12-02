from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from accounts.content_roles import CONTENT_AI
from accounts.permissions import IsAdmin
from content_seo.permissions import RequireContentCapability
from ai.views import UnthrottledAPIView
from content_seo.admin_serializers import AdminContentAiJobSerializer
from content_seo.audit import record_content_audit
from content_seo.models import ContentAiJob, ContentAiReviewIssue, SeoArticle
from content_seo.services.content_ai_service import (
    apply_job_result,
    cancel_job,
    content_ai_provider_status,
    enqueue_content_ai_job,
    resolve_review_issue,
    retry_job,
    run_editorial_review,
)


class AdminContentAiProviderStatusView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def get(self, request):
        return Response(content_ai_provider_status())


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
        return Response(AdminContentAiJobSerializer(job).data, status=status.HTTP_201_CREATED)


class AdminContentAiJobCreateView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def post(self, request, article_id: str):
        try:
            article = SeoArticle.objects.get(pk=article_id)
        except SeoArticle.DoesNotExist as exc:
            raise NotFound() from exc
        operation = (request.data.get("operation") or "").strip()
        allowed = {choice[0] for choice in ContentAiJob.Operation.choices}
        if operation not in allowed:
            raise ValidationError({"operation": "Noto'g'ri operation."})
        admin = getattr(request, "user", None)
        job = enqueue_content_ai_job(
            article,
            operation=operation,
            admin_id=getattr(admin, "id", None),
            input_payload=request.data.get("input") or {},
            idempotency_key=(request.data.get("idempotency_key") or "").strip(),
        )
        record_content_audit(
            request,
            "content_ai_job",
            str(article.id),
            operation,
            after={"job_id": str(job.id), "status": job.status},
        )
        return Response(AdminContentAiJobSerializer(job).data, status=status.HTTP_201_CREATED)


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


class AdminContentAiJobCancelView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def post(self, request, job_id: str):
        try:
            job = ContentAiJob.objects.select_related("article").get(pk=job_id)
        except ContentAiJob.DoesNotExist as exc:
            raise NotFound() from exc
        job = cancel_job(job)
        return Response(AdminContentAiJobSerializer(job).data)


class AdminContentAiJobRetryView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def post(self, request, job_id: str):
        try:
            job = ContentAiJob.objects.select_related("article").get(pk=job_id)
        except ContentAiJob.DoesNotExist as exc:
            raise NotFound() from exc
        job = retry_job(job)
        return Response(AdminContentAiJobSerializer(job).data)


class AdminContentAiJobApplyView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def post(self, request, job_id: str):
        try:
            job = ContentAiJob.objects.select_related("article").get(pk=job_id)
        except ContentAiJob.DoesNotExist as exc:
            raise NotFound() from exc
        admin = getattr(request, "user", None)
        fields = request.data.get("fields")
        if fields is not None and not isinstance(fields, list):
            raise ValidationError({"fields": "List bo'lishi kerak."})
        article = apply_job_result(job, admin_id=getattr(admin, "id", None), fields=fields)
        from content_seo.admin_serializers import AdminSeoArticleSerializer

        record_content_audit(
            request,
            "content_ai_apply",
            str(article.id),
            job.operation,
            after={"job_id": str(job.id)},
        )
        return Response(AdminSeoArticleSerializer(article, context={"request": request}).data)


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