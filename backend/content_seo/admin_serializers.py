from rest_framework import serializers

from content_seo.models import (
    ContentAiJob,
    ContentAiReviewIssue,
    SeoArticle,
    SeoArticleRevision,
    SeoValidationIssue,
    SeoValidationRun,
)
from content_seo.services.seo_validation_service import build_summary, latest_run_for_article
from content_seo.serializers import SeoArticleSerializer


class AdminSeoArticleSerializer(serializers.ModelSerializer):
    cover_image_url = serializers.SerializerMethodField()
    published_locales = serializers.SerializerMethodField()
    seo_validation = serializers.SerializerMethodField()
    latest_seo_run = serializers.SerializerMethodField()
    preview_path = serializers.SerializerMethodField()

    class Meta:
        model = SeoArticle
        fields = (
            "id",
            "slug",
            "locale",
            "category",
            "title",
            "seo_title",
            "meta_description",
            "excerpt",
            "content",
            "cover_image_path",
            "cover_image_url",
            "cover_alt",
            "cover_width",
            "cover_height",
            "author",
            "author_slug",
            "is_featured",
            "homepage_rank",
            "reviewed_by",
            "sources",
            "status",
            "workflow_status",
            "scheduled_publish_at",
            "content_revision",
            "ai_review_status",
            "related_morf_service",
            "related_style_ids",
            "related_slugs",
            "conversion_cta_href",
            "conversion_cta_label",
            "conversion_event",
            "published_at",
            "published_snapshot",
            "pending_public_changes",
            "created_at",
            "updated_at",
            "published_locales",
            "seo_validation",
            "latest_seo_run",
            "preview_path",
        )
        read_only_fields = (
            "id",
            "created_at",
            "updated_at",
            "published_locales",
            "seo_validation",
            "latest_seo_run",
            "preview_path",
            "content_revision",
        )

    def get_cover_image_url(self, obj: SeoArticle) -> str:
        return SeoArticleSerializer(obj, context=self.context).get_cover_image_url(obj)

    def get_published_locales(self, obj: SeoArticle) -> list[str]:
        return SeoArticleSerializer(obj, context=self.context).get_published_locales(obj)

    def get_seo_validation(self, obj: SeoArticle) -> dict:
        return build_summary(obj)

    def get_latest_seo_run(self, obj: SeoArticle) -> dict | None:
        run = latest_run_for_article(obj)
        if not run:
            return None
        return AdminSeoValidationRunSerializer(run).data

    def get_preview_path(self, obj: SeoArticle) -> str:
        base = "/blog" if obj.locale == "uz" else f"/{obj.locale}/blog"
        return f"{base}/{obj.slug}"


class AdminSeoArticleWriteSerializer(serializers.ModelSerializer):
    expected_revision = serializers.IntegerField(required=False, write_only=True)

    class Meta:
        model = SeoArticle
        fields = (
            "slug",
            "locale",
            "category",
            "title",
            "seo_title",
            "meta_description",
            "excerpt",
            "content",
            "cover_image_path",
            "cover_alt",
            "cover_width",
            "cover_height",
            "author",
            "author_slug",
            "is_featured",
            "homepage_rank",
            "reviewed_by",
            "sources",
            "related_morf_service",
            "related_style_ids",
            "related_slugs",
            "conversion_cta_href",
            "conversion_cta_label",
            "conversion_event",
            "expected_revision",
        )

    def validate_locale(self, value: str) -> str:
        value = (value or "").strip().lower()
        if value not in dict(SeoArticle.Locale.choices):
            raise serializers.ValidationError("Noto'g'ri locale.")
        return value


class AdminSeoArticleRevisionSerializer(serializers.ModelSerializer):
    class Meta:
        model = SeoArticleRevision
        fields = (
            "id",
            "revision_number",
            "summary",
            "snapshot",
            "created_by_admin_id",
            "created_at",
        )
        read_only_fields = fields


class AdminSeoValidationIssueSerializer(serializers.ModelSerializer):
    class Meta:
        model = SeoValidationIssue
        fields = ("code", "kind", "message", "section", "excerpt")
        read_only_fields = fields


class AdminSeoValidationRunSerializer(serializers.ModelSerializer):
    issues = AdminSeoValidationIssueSerializer(many=True, read_only=True)

    class Meta:
        model = SeoValidationRun
        fields = (
            "id",
            "article_content_revision",
            "error_count",
            "warning_count",
            "passed",
            "created_at",
            "issues",
        )
        read_only_fields = fields


class AdminContentAiReviewIssueSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContentAiReviewIssue
        fields = (
            "id",
            "category",
            "severity",
            "section",
            "excerpt",
            "explanation",
            "suggested_correction",
            "requires_human",
            "resolution_status",
            "created_at",
        )
        read_only_fields = fields


class AdminContentAiJobSerializer(serializers.ModelSerializer):
    review_issues = AdminContentAiReviewIssueSerializer(many=True, read_only=True)
    is_synthetic = serializers.SerializerMethodField()

    class Meta:
        model = ContentAiJob
        fields = (
            "id",
            "operation",
            "status",
            "provider",
            "is_synthetic",
            "model_name",
            "source_revision",
            "is_stale",
            "error_message",
            "input_tokens",
            "output_tokens",
            "estimated_cost_usd",
            "result_payload",
            "created_at",
            "completed_at",
            "cancelled_at",
            "idempotency_key",
            "progress_percent",
            "progress_message",
            "retry_count",
            "started_at",
            "budget_reserved_usd",
            "review_issues",
        )
        read_only_fields = fields

    def get_is_synthetic(self, obj: ContentAiJob) -> bool:
        return (obj.provider or "").strip().lower() == "fixture"


class AdminSeoArticleGroupSerializer(serializers.Serializer):
    slug = serializers.CharField()
    category = serializers.CharField()
    title_primary = serializers.CharField()
    locales = serializers.DictField()
    missing_locales = serializers.ListField(child=serializers.CharField())
    seo_errors = serializers.IntegerField()
    seo_warnings = serializers.IntegerField()
    workflow_summary = serializers.CharField()
    updated_at = serializers.DateTimeField()
    published_locales = serializers.ListField(child=serializers.CharField())