import uuid

from django.db import models


class SeoArticle(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"

    class WorkflowStatus(models.TextChoices):
        DRAFT = "draft", "Draft"
        IN_REVIEW = "in_review", "In review"
        APPROVED = "approved", "Approved"
        SCHEDULED = "scheduled", "Scheduled"
        ARCHIVED = "archived", "Archived"

    class AiReviewStatus(models.TextChoices):
        NONE = "none", "None"
        PENDING = "pending", "Pending"
        COMPLETED = "completed", "Completed"

    class Locale(models.TextChoices):
        UZ = "uz", "Uzbek"
        RU = "ru", "Russian"
        EN = "en", "English"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=120)
    locale = models.CharField(max_length=8, choices=Locale.choices, default=Locale.UZ)
    category = models.CharField(max_length=64, blank=True, default="")
    title = models.CharField(max_length=200)
    seo_title = models.CharField(max_length=200, blank=True, default="")
    meta_description = models.CharField(max_length=320, blank=True, default="")
    excerpt = models.TextField(blank=True, default="")
    content = models.TextField(blank=True, default="")
    cover_image_path = models.CharField(max_length=255, blank=True, default="")
    cover_alt = models.CharField(max_length=240, blank=True, default="")
    cover_width = models.PositiveIntegerField(default=0)
    cover_height = models.PositiveIntegerField(default=0)
    author = models.CharField(max_length=120, blank=True, default="MySaloon")
    reviewed_by = models.CharField(max_length=120, blank=True, default="")
    sources = models.JSONField(default=list, blank=True)
    related_slugs = models.JSONField(default=list, blank=True)
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.DRAFT,
        db_index=True,
    )
    workflow_status = models.CharField(
        max_length=16,
        choices=WorkflowStatus.choices,
        default=WorkflowStatus.DRAFT,
        db_index=True,
    )
    scheduled_publish_at = models.DateTimeField(null=True, blank=True, db_index=True)
    content_revision = models.PositiveIntegerField(default=1)
    ai_review_status = models.CharField(
        max_length=16,
        choices=AiReviewStatus.choices,
        default=AiReviewStatus.NONE,
        db_index=True,
    )
    related_morf_service = models.CharField(max_length=64, blank=True, default="")
    related_style_ids = models.JSONField(default=list, blank=True)
    conversion_cta_href = models.CharField(max_length=255, blank=True, default="/ai-style")
    conversion_cta_label = models.CharField(max_length=120, blank=True, default="Boshlash")
    conversion_event = models.CharField(max_length=64, blank=True, default="blog_article_view")
    published_at = models.DateTimeField(null=True, blank=True)
    published_snapshot = models.JSONField(default=dict, blank=True)
    pending_public_changes = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        constraints = [
            models.UniqueConstraint(fields=["slug", "locale"], name="uniq_seo_article_slug_locale"),
        ]

    def __str__(self) -> str:
        return f"{self.slug} ({self.locale})"


class SeoArticleRevision(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    article = models.ForeignKey(
        SeoArticle,
        on_delete=models.CASCADE,
        related_name="revisions",
    )
    revision_number = models.PositiveIntegerField()
    snapshot = models.JSONField(default=dict)
    summary = models.CharField(max_length=200, blank=True, default="")
    created_by_admin_id = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-revision_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["article", "revision_number"],
                name="uniq_seo_article_revision",
            ),
        ]


class SeoValidationRun(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    article = models.ForeignKey(
        SeoArticle,
        on_delete=models.CASCADE,
        related_name="seo_validation_runs",
    )
    article_content_revision = models.PositiveIntegerField(db_index=True)
    error_count = models.PositiveIntegerField(default=0)
    warning_count = models.PositiveIntegerField(default=0)
    passed = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]


class SeoValidationIssue(models.Model):
    class Kind(models.TextChoices):
        ERROR = "error", "Error"
        WARNING = "warning", "Warning"
        RECOMMENDATION = "recommendation", "Recommendation"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    run = models.ForeignKey(
        SeoValidationRun,
        on_delete=models.CASCADE,
        related_name="issues",
    )
    code = models.CharField(max_length=64, db_index=True)
    kind = models.CharField(max_length=24, choices=Kind.choices, db_index=True)
    message = models.TextField()
    section = models.CharField(max_length=64, blank=True, default="")
    excerpt = models.CharField(max_length=240, blank=True, default="")

    class Meta:
        ordering = ["kind", "code"]


class ContentAiJob(models.Model):
    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        RUNNING = "running", "Running"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"

    class Operation(models.TextChoices):
        EDITORIAL_REVIEW = "editorial_review", "Editorial review"
        GENERATE_DRAFT = "generate_draft", "Generate draft"
        TRANSLATE = "translate", "Translate"
        SEO_ASSIST = "seo_assist", "SEO assist"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    article = models.ForeignKey(
        SeoArticle,
        on_delete=models.CASCADE,
        related_name="ai_jobs",
    )
    source_revision = models.PositiveIntegerField(db_index=True)
    operation = models.CharField(max_length=32, choices=Operation.choices, db_index=True)
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.QUEUED,
        db_index=True,
    )
    provider = models.CharField(max_length=32, default="mock")
    model_name = models.CharField(max_length=64, default="mock-content-v1")
    prompt_version = models.CharField(max_length=16, default="1")
    input_payload = models.JSONField(default=dict, blank=True)
    result_payload = models.JSONField(default=dict, blank=True)
    error_message = models.TextField(blank=True, default="")
    input_tokens = models.PositiveIntegerField(default=0)
    output_tokens = models.PositiveIntegerField(default=0)
    estimated_cost_usd = models.DecimalField(max_digits=10, decimal_places=6, default=0)
    is_stale = models.BooleanField(default=False, db_index=True)
    created_by_admin_id = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class ContentAiReviewIssue(models.Model):
    class Severity(models.TextChoices):
        LOW = "low", "Low"
        MEDIUM = "medium", "Medium"
        HIGH = "high", "High"

    class Resolution(models.TextChoices):
        OPEN = "open", "Open"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"
        APPLIED = "applied", "Applied"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    job = models.ForeignKey(
        ContentAiJob,
        on_delete=models.CASCADE,
        related_name="review_issues",
    )
    category = models.CharField(max_length=64, db_index=True)
    severity = models.CharField(max_length=16, choices=Severity.choices, default=Severity.MEDIUM)
    section = models.CharField(max_length=64, blank=True, default="")
    excerpt = models.TextField(blank=True, default="")
    explanation = models.TextField()
    suggested_correction = models.TextField(blank=True, default="")
    requires_human = models.BooleanField(default=True)
    resolution_status = models.CharField(
        max_length=16,
        choices=Resolution.choices,
        default=Resolution.OPEN,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["severity", "category"]