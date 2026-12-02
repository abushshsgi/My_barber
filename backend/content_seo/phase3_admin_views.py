from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from accounts.content_roles import CONTENT_AI
from accounts.permissions import IsAdmin
from ai.views import UnthrottledAPIView
from content_seo.audit import record_content_audit
from content_seo.models import (
    BrandKnowledgeEntry,
    ContentAiJob,
    ContentCreativeJob,
    ContentSocialDraft,
    ContentTranslationMemoryEntry,
    SeoAnalyticsSyncRun,
)
from content_seo.permissions import RequireContentCapability
from content_seo.services.content_ai.queue import queue_health
from content_seo.services.creative_studio import create_creative_job, estimate_creative_cost_usd, list_creative_models
from content_seo.services.brand_knowledge import seed_verified_brand_knowledge


class AdminContentAiJobsHealthView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def get(self, request):
        return Response(queue_health())


class AdminContentAiJobsRecentView(UnthrottledAPIView):
    """Platform-wide recent Content AI jobs for admin job management."""

    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def get(self, request):
        from content_seo.admin_serializers import AdminContentAiJobSerializer

        try:
            limit = min(max(int(request.query_params.get("limit", 50)), 1), 100)
        except (TypeError, ValueError):
            limit = 50
        status_filter = (request.query_params.get("status") or "").strip()
        qs = (
            ContentAiJob.objects.select_related("article")
            .prefetch_related("review_issues")
            .order_by("-created_at")
        )
        if status_filter:
            qs = qs.filter(status=status_filter)
        rows = qs[:limit]
        data = AdminContentAiJobSerializer(rows, many=True).data
        for job, row in zip(rows, data, strict=True):
            row["article_id"] = str(job.article_id)
            row["article_slug"] = job.article.slug
            row["article_locale"] = job.article.locale
        return Response(data)


class AdminContentAiJobDetailView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def get(self, request, job_id: str):
        from content_seo.admin_serializers import AdminContentAiJobSerializer

        try:
            job = ContentAiJob.objects.prefetch_related("review_issues").get(pk=job_id)
        except ContentAiJob.DoesNotExist as exc:
            raise NotFound() from exc
        return Response(AdminContentAiJobSerializer(job).data)


class AdminBrandKnowledgeListView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def get(self, request):
        status_filter = (request.query_params.get("status") or "").strip()
        qs = BrandKnowledgeEntry.objects.order_by("-updated_at")
        if status_filter:
            qs = qs.filter(status=status_filter)
        rows = [
            {
                "id": str(r.id),
                "category": r.category,
                "key": r.key,
                "locale": r.locale,
                "title": r.title,
                "body": r.body,
                "version": r.version,
                "status": r.status,
                "approved_at": r.approved_at.isoformat() if r.approved_at else None,
                "updated_at": r.updated_at.isoformat(),
            }
            for r in qs[:100]
        ]
        return Response({"entries": rows})

    def post(self, request):
        data = request.data or {}
        category = (data.get("category") or "").strip()
        key = (data.get("key") or "").strip()
        if not category or not key:
            raise ValidationError({"detail": "category va key kerak."})
        admin = getattr(request, "user", None)
        row = BrandKnowledgeEntry.objects.create(
            category=category,
            key=key,
            locale=(data.get("locale") or "").strip()[:8],
            title=(data.get("title") or "").strip()[:200],
            body=(data.get("body") or "").strip(),
            version=int(data.get("version") or 1),
            status=BrandKnowledgeEntry.Status.DRAFT,
            created_by_admin_id=getattr(admin, "id", None),
        )
        record_content_audit(request, "brand_knowledge_create", str(row.id), key)
        return Response({"id": str(row.id)}, status=status.HTTP_201_CREATED)


class AdminBrandKnowledgeApproveView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def post(self, request, entry_id: str):
        from django.utils import timezone

        try:
            row = BrandKnowledgeEntry.objects.get(pk=entry_id)
        except BrandKnowledgeEntry.DoesNotExist as exc:
            raise NotFound() from exc
        admin = getattr(request, "user", None)
        row.status = BrandKnowledgeEntry.Status.APPROVED
        row.approved_at = timezone.now()
        row.approved_by_admin_id = getattr(admin, "id", None)
        row.save()
        return Response({"id": str(row.id), "status": row.status})


class AdminBrandKnowledgeSeedView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def post(self, request):
        n = seed_verified_brand_knowledge()
        return Response({"created": n})


class AdminSocialDraftListView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def get(self, request):
        platform = (request.query_params.get("platform") or "").strip()
        qs = ContentSocialDraft.objects.order_by("-updated_at")
        if platform:
            qs = qs.filter(platform=platform)
        rows = [
            {
                "id": str(r.id),
                "platform": r.platform,
                "locale": r.locale,
                "title": r.title,
                "body": r.body,
                "workflow_status": r.workflow_status,
                "template_key": r.template_key,
                "updated_at": r.updated_at.isoformat(),
            }
            for r in qs[:100]
        ]
        return Response({"drafts": rows})

    def post(self, request):
        data = request.data or {}
        platform = (data.get("platform") or "").strip()
        if platform not in {c[0] for c in ContentSocialDraft.Platform.choices}:
            raise ValidationError({"platform": "Noto'g'ri."})
        admin = getattr(request, "user", None)
        row = ContentSocialDraft.objects.create(
            platform=platform,
            locale=data.get("locale", "uz"),
            title=(data.get("title") or "").strip()[:200],
            body=(data.get("body") or "").strip(),
            template_key=(data.get("template_key") or "").strip()[:64],
            brand_snapshot=data.get("brand_snapshot") or {},
            created_by_admin_id=getattr(admin, "id", None),
        )
        return Response({"id": str(row.id)}, status=status.HTTP_201_CREATED)


class AdminSocialDraftGenerateView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def post(self, request, draft_id: str):
        try:
            row = ContentSocialDraft.objects.get(pk=draft_id)
        except ContentSocialDraft.DoesNotExist as exc:
            raise NotFound() from exc
        from content_seo.admin_serializers import AdminContentAiJobSerializer
        from content_seo.services.social_studio import enqueue_social_draft_generation

        admin = getattr(request, "user", None)
        brief = (request.data or {}).get("brief") or ""
        if "linked_article_id" in (request.data or {}):
            raw = request.data.get("linked_article_id")
            row.linked_article_id = raw if raw else None
            row.save(update_fields=["linked_article_id", "updated_at"])
        job = enqueue_social_draft_generation(row, admin_id=getattr(admin, "id", None), brief=str(brief))
        record_content_audit(
            request,
            "social_ai_generate",
            str(row.id),
            row.platform,
            after={"job_id": str(job.id), "status": job.status},
        )
        return Response(AdminContentAiJobSerializer(job).data, status=status.HTTP_201_CREATED)


class AdminSocialDraftDetailView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def get(self, request, draft_id: str):
        try:
            row = ContentSocialDraft.objects.get(pk=draft_id)
        except ContentSocialDraft.DoesNotExist as exc:
            raise NotFound() from exc
        job = None
        if row.ai_job_id:
            job = ContentAiJob.objects.filter(pk=row.ai_job_id).first()
        return Response(
            {
                "id": str(row.id),
                "platform": row.platform,
                "locale": row.locale,
                "title": row.title,
                "body": row.body,
                "workflow_status": row.workflow_status,
                "template_key": row.template_key,
                "linked_article_id": str(row.linked_article_id) if row.linked_article_id else None,
                "ai_job_id": str(row.ai_job_id) if row.ai_job_id else None,
                "ai_job_status": job.status if job else None,
                "updated_at": row.updated_at.isoformat(),
            }
        )

    def patch(self, request, draft_id: str):
        try:
            row = ContentSocialDraft.objects.get(pk=draft_id)
        except ContentSocialDraft.DoesNotExist as exc:
            raise NotFound() from exc
        history = list(row.revision_history or [])
        history.append({"title": row.title, "body": row.body})
        if len(history) > 20:
            history = history[-20:]
        row.revision_history = history
        if "title" in request.data:
            row.title = str(request.data.get("title") or "")[:200]
        if "body" in request.data:
            row.body = str(request.data.get("body") or "")
        if "workflow_status" in request.data:
            row.workflow_status = str(request.data.get("workflow_status") or row.workflow_status)[:16]
        row.save()
        return Response({"id": str(row.id)})


class AdminCreativeModelsView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def get(self, request):
        return Response({"models": list_creative_models(), "aspect_ratios": list(
            __import__("content_seo.services.creative_studio", fromlist=["ASPECT_TO_SIZE"]).ASPECT_TO_SIZE.keys()
        )})


class AdminCreativeEstimateView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def post(self, request):
        purpose = (request.data.get("purpose") or "article_cover").strip()
        model_name = (request.data.get("model_name") or "").strip()
        cost = estimate_creative_cost_usd(model_name=model_name, purpose=purpose)
        return Response({"estimated_cost_usd": str(cost), "requires_confirmation": True})


class AdminCreativeGenerateView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def post(self, request):
        admin = getattr(request, "user", None)
        job = create_creative_job(
            purpose=(request.data.get("purpose") or "article_cover").strip(),
            prompt=(request.data.get("prompt") or "").strip(),
            aspect_ratio=(request.data.get("aspect_ratio") or "16:9").strip(),
            model_name=(request.data.get("model_name") or "").strip(),
            admin_id=getattr(admin, "id", None),
            article_id=(request.data.get("article_id") or None),
            confirmed=bool(request.data.get("confirmed")),
        )
        return Response(
            {
                "id": str(job.id),
                "status": job.status,
                "result_media_path": job.result_media_path,
                "estimated_cost_usd": str(job.estimated_cost_usd),
                "error_message": job.error_message,
            },
            status=status.HTTP_201_CREATED,
        )


class AdminCreativeHistoryView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = CONTENT_AI

    def get(self, request):
        rows = [
            {
                "id": str(j.id),
                "purpose": j.purpose,
                "status": j.status,
                "model_name": j.model_name,
                "aspect_ratio": j.aspect_ratio,
                "result_media_path": j.result_media_path,
                "created_at": j.created_at.isoformat(),
            }
            for j in ContentCreativeJob.objects.order_by("-created_at")[:50]
        ]
        return Response({"jobs": rows})


class AdminTranslationMemoryView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = "content.translate"

    def get(self, request):
        target = (request.query_params.get("target_locale") or "").strip()
        qs = ContentTranslationMemoryEntry.objects.order_by("-created_at")
        if target:
            qs = qs.filter(target_locale=target)
        rows = [
            {
                "id": str(r.id),
                "source_locale": r.source_locale,
                "target_locale": r.target_locale,
                "source_text": r.source_text[:500],
                "target_text": r.target_text[:500],
                "is_approved": r.is_approved,
            }
            for r in qs[:100]
        ]
        return Response({"entries": rows})

    def post(self, request):
        import hashlib

        data = request.data or {}
        source = (data.get("source_text") or "").strip()
        target_text = (data.get("target_text") or "").strip()
        if not source or not target_text:
            raise ValidationError({"detail": "source_text va target_text kerak."})
        source_locale = (data.get("source_locale") or "uz").strip()
        target_locale = (data.get("target_locale") or "ru").strip()
        h = hashlib.sha256(source.encode("utf-8")).hexdigest()
        row, _ = ContentTranslationMemoryEntry.objects.update_or_create(
            source_hash=h,
            target_locale=target_locale,
            defaults={
                "source_locale": source_locale,
                "source_text": source,
                "target_text": target_text,
                "is_approved": False,
            },
        )
        return Response({"id": str(row.id)}, status=status.HTTP_201_CREATED)


class AdminTranslationMemoryApproveView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = "content.translate"

    def post(self, request, entry_id: str):
        try:
            row = ContentTranslationMemoryEntry.objects.get(pk=entry_id)
        except ContentTranslationMemoryEntry.DoesNotExist as exc:
            raise NotFound() from exc
        admin = getattr(request, "user", None)
        row.is_approved = True
        row.approved_by_admin_id = getattr(admin, "id", None)
        row.save()
        return Response({"id": str(row.id), "is_approved": True})


class AdminSeoSyncHistoryView(UnthrottledAPIView):
    permission_classes = [IsAdmin, RequireContentCapability]
    required_content_capability = "content.view"

    def get(self, request):
        rows = [
            {
                "id": str(r.id),
                "provider": r.provider,
                "status": r.status,
                "rows_ingested": r.rows_ingested,
                "error_message": r.error_message,
                "started_at": r.started_at.isoformat(),
                "finished_at": r.finished_at.isoformat() if r.finished_at else None,
            }
            for r in SeoAnalyticsSyncRun.objects.order_by("-started_at")[:30]
        ]
        return Response({"runs": rows})