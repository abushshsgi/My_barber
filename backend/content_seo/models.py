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
    approved_at = models.DateTimeField(
        null=True,
        blank=True,
        db_index=True,
        help_text="Editorial approve — required before schedule/publish.",
    )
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
    is_featured = models.BooleanField(default=False, db_index=True)
    homepage_rank = models.PositiveSmallIntegerField(default=0, db_index=True)
    author_slug = models.SlugField(max_length=64, blank=True, default="", db_index=True)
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
        GENERATE_OUTLINE = "generate_outline", "Generate outline"
        GENERATE_SECTION = "generate_section", "Generate section"
        REWRITE = "rewrite", "Rewrite"
        EXPAND = "expand", "Expand"
        SUMMARIZE = "summarize", "Summarize"
        INTERNAL_LINKS = "internal_links", "Internal links"
        TRANSLATE = "translate", "Translate"
        SEO_ASSIST = "seo_assist", "SEO assist"
        GENERATE_HEADLINE = "generate_headline", "Generate headline"
        GENERATE_DESCRIPTION = "generate_description", "Generate description"
        AD_COPY = "ad_copy", "Advertising copy"
        CONTENT_BRIEF = "content_brief", "Content brief"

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
    provider = models.CharField(max_length=32, default="unavailable")
    model_name = models.CharField(max_length=64, default="")
    idempotency_key = models.CharField(max_length=96, blank=True, default="", db_index=True)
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
    cancelled_at = models.DateTimeField(null=True, blank=True)
    progress_percent = models.PositiveSmallIntegerField(default=0)
    progress_message = models.CharField(max_length=200, blank=True, default="")
    retry_count = models.PositiveSmallIntegerField(default=0)
    max_retries = models.PositiveSmallIntegerField(default=3)
    started_at = models.DateTimeField(null=True, blank=True, db_index=True)
    budget_reserved_usd = models.DecimalField(max_digits=10, decimal_places=6, default=0)
    lease_expires_at = models.DateTimeField(null=True, blank=True, db_index=True)
    billing_settled = models.BooleanField(default=False, db_index=True)

    class Meta:
        ordering = ["-created_at"]


class BrandKnowledgeEntry(models.Model):
    class Category(models.TextChoices):
        COMPANY = "company", "Company"
        PRODUCT = "product", "Product"
        FEATURE = "feature", "Feature"
        TERMINOLOGY = "terminology", "Terminology"
        VOICE = "voice", "Voice and tone"
        AUDIENCE = "audience", "Target audience"
        CLAIM_APPROVED = "claim_approved", "Approved claim"
        CLAIM_PROHIBITED = "claim_prohibited", "Prohibited claim"
        GUIDELINE = "guideline", "Content guideline"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PENDING = "pending_approval", "Pending approval"
        APPROVED = "approved", "Approved"
        ARCHIVED = "archived", "Archived"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    category = models.CharField(max_length=32, choices=Category.choices, db_index=True)
    key = models.CharField(max_length=96, db_index=True)
    locale = models.CharField(
        max_length=8,
        choices=[*SeoArticle.Locale.choices, ("", "All")],
        blank=True,
        default="",
    )
    title = models.CharField(max_length=200, blank=True, default="")
    body = models.TextField()
    version = models.PositiveIntegerField(default=1)
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.DRAFT,
        db_index=True,
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    approved_by_admin_id = models.PositiveIntegerField(null=True, blank=True)
    created_by_admin_id = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["category", "key", "-version"]
        constraints = [
            models.UniqueConstraint(
                fields=["category", "key", "locale", "version"],
                name="uniq_brand_knowledge_version",
            ),
        ]


class ContentSocialDraft(models.Model):
    class Platform(models.TextChoices):
        INSTAGRAM_POST = "instagram_post", "Instagram post"
        INSTAGRAM_STORY = "instagram_story", "Instagram Story"
        INSTAGRAM_REELS = "instagram_reels", "Instagram Reels script"
        TELEGRAM = "telegram", "Telegram"
        TIKTOK = "tiktok", "TikTok script"
        AD_CAMPAIGN = "ad_campaign", "Ad campaign"
        PRODUCT_ANNOUNCEMENT = "product_announcement", "Product announcement"
        EDUCATIONAL = "educational", "Educational"

    class WorkflowStatus(models.TextChoices):
        DRAFT = "draft", "Draft"
        REVIEW = "review", "In review"
        APPROVED = "approved", "Approved"
        ARCHIVED = "archived", "Archived"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    platform = models.CharField(max_length=32, choices=Platform.choices, db_index=True)
    locale = models.CharField(max_length=8, choices=SeoArticle.Locale.choices, default=SeoArticle.Locale.UZ)
    title = models.CharField(max_length=200, blank=True, default="")
    body = models.TextField(blank=True, default="")
    template_key = models.CharField(max_length=64, blank=True, default="")
    workflow_status = models.CharField(
        max_length=16,
        choices=WorkflowStatus.choices,
        default=WorkflowStatus.DRAFT,
        db_index=True,
    )
    brand_snapshot = models.JSONField(default=dict, blank=True)
    revision_history = models.JSONField(default=list, blank=True)
    linked_article_id = models.UUIDField(null=True, blank=True, db_index=True)
    ai_job_id = models.UUIDField(null=True, blank=True, db_index=True)
    created_by_admin_id = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]


class ContentCreativeJob(models.Model):
    class Purpose(models.TextChoices):
        ARTICLE_COVER = "article_cover", "Article cover"
        SOCIAL_GRAPHIC = "social_graphic", "Social graphic"
        AD_CREATIVE = "ad_creative", "Ad creative"
        BLOG_ILLUSTRATION = "blog_illustration", "Blog illustration"

    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        RUNNING = "running", "Running"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    purpose = models.CharField(max_length=32, choices=Purpose.choices, db_index=True)
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.QUEUED,
        db_index=True,
    )
    provider = models.CharField(max_length=32, default="runware")
    model_name = models.CharField(max_length=120, blank=True, default="")
    aspect_ratio = models.CharField(max_length=16, default="16:9")
    prompt = models.TextField(blank=True, default="")
    confirmed_at = models.DateTimeField(null=True, blank=True)
    confirmed_by_admin_id = models.PositiveIntegerField(null=True, blank=True)
    result_media_path = models.CharField(max_length=320, blank=True, default="")
    estimated_cost_usd = models.DecimalField(max_digits=10, decimal_places=6, default=0)
    error_message = models.TextField(blank=True, default="")
    article_id = models.UUIDField(null=True, blank=True, db_index=True)
    created_by_admin_id = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class ContentTranslationMemoryEntry(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    source_locale = models.CharField(max_length=8)
    target_locale = models.CharField(max_length=8)
    source_text = models.TextField()
    source_hash = models.CharField(max_length=64, db_index=True)
    target_text = models.TextField()
    is_approved = models.BooleanField(default=False, db_index=True)
    approved_by_admin_id = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["source_hash", "target_locale"],
                name="uniq_translation_memory",
            ),
        ]


class SeoAnalyticsSyncRun(models.Model):
    class Provider(models.TextChoices):
        GSC = "gsc", "Google Search Console"
        GA4 = "ga4", "Google Analytics 4"

    class Status(models.TextChoices):
        STARTED = "started", "Started"
        SUCCESS = "success", "Success"
        FAILED = "failed", "Failed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.CharField(max_length=8, choices=Provider.choices, db_index=True)
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.STARTED,
        db_index=True,
    )
    rows_ingested = models.PositiveIntegerField(default=0)
    error_message = models.TextField(blank=True, default="")
    started_at = models.DateTimeField(auto_now_add=True, db_index=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at"]


class ContentTranslationGlossaryTerm(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    source_locale = models.CharField(max_length=8, choices=SeoArticle.Locale.choices)
    target_locale = models.CharField(max_length=8, choices=SeoArticle.Locale.choices)
    source_term = models.CharField(max_length=120)
    preferred_translation = models.CharField(max_length=200)
    notes = models.CharField(max_length=240, blank=True, default="")
    is_active = models.BooleanField(default=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["source_locale", "target_locale", "source_term"]
        constraints = [
            models.UniqueConstraint(
                fields=["source_locale", "target_locale", "source_term"],
                name="uniq_glossary_term",
            ),
        ]


class SeoAnalyticsConnection(models.Model):
    class Provider(models.TextChoices):
        GSC = "gsc", "Google Search Console"
        GA4 = "ga4", "Google Analytics 4"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    provider = models.CharField(max_length=8, choices=Provider.choices, unique=True)
    is_connected = models.BooleanField(default=False, db_index=True)
    property_identifier = models.CharField(max_length=320, blank=True, default="")
    last_sync_at = models.DateTimeField(null=True, blank=True)
    last_sync_status = models.CharField(max_length=32, blank=True, default="")
    last_sync_error = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class SeoSearchConsoleDailyMetric(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    metric_date = models.DateField(db_index=True)
    query = models.CharField(max_length=512, blank=True, default="", db_index=True)
    page_path = models.CharField(max_length=512, blank=True, default="", db_index=True)
    country = models.CharField(max_length=8, blank=True, default="")
    device = models.CharField(max_length=16, blank=True, default="")
    clicks = models.PositiveIntegerField(default=0)
    impressions = models.PositiveIntegerField(default=0)
    ctr = models.DecimalField(max_digits=8, decimal_places=6, default=0)
    position = models.DecimalField(max_digits=8, decimal_places=3, default=0)
    synced_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        indexes = [
            models.Index(fields=["metric_date", "query"]),
            models.Index(fields=["metric_date", "page_path"]),
        ]


class SeoGa4DailyMetric(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    metric_date = models.DateField(db_index=True)
    page_path = models.CharField(max_length=512, blank=True, default="", db_index=True)
    event_name = models.CharField(max_length=64, blank=True, default="", db_index=True)
    sessions = models.PositiveIntegerField(default=0)
    active_users = models.PositiveIntegerField(default=0)
    engaged_sessions = models.PositiveIntegerField(default=0)
    conversions = models.PositiveIntegerField(default=0)
    synced_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        indexes = [
            models.Index(fields=["metric_date", "page_path"]),
            models.Index(fields=["metric_date", "event_name"]),
        ]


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


class ContentEditorialAuthor(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=64, unique=True)
    display_name = models.CharField(max_length=120)
    bio = models.TextField(blank=True, default="")
    avatar_path = models.CharField(max_length=255, blank=True, default="")
    role = models.CharField(max_length=64, blank=True, default="")
    locale = models.CharField(
        max_length=8,
        choices=SeoArticle.Locale.choices,
        blank=True,
        default="",
    )
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["display_name"]


class SeoArticleEngagement(models.Model):
    class FeedbackKind(models.TextChoices):
        HELPFUL = "helpful", "Helpful"
        NOT_HELPFUL = "not_helpful", "Not helpful"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    article = models.ForeignKey(
        SeoArticle,
        on_delete=models.CASCADE,
        related_name="engagements",
    )
    visitor_key = models.CharField(max_length=64, db_index=True)
    feedback = models.CharField(
        max_length=16,
        choices=FeedbackKind.choices,
        blank=True,
        default="",
    )
    comment = models.CharField(max_length=500, blank=True, default="")
    user = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="article_engagements",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["article", "visitor_key"],
                name="uniq_article_engagement_visitor",
            ),
        ]


class SeoArticleBookmark(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    article = models.ForeignKey(
        SeoArticle,
        on_delete=models.CASCADE,
        related_name="bookmarks",
    )
    visitor_key = models.CharField(max_length=64, db_index=True)
    user = models.ForeignKey(
        "accounts.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="article_bookmarks",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["article", "visitor_key"],
                name="uniq_article_bookmark_visitor",
            ),
        ]


class ContentNewsletterSignup(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(db_index=True)
    locale = models.CharField(max_length=8, choices=SeoArticle.Locale.choices, default=SeoArticle.Locale.UZ)
    consent_text = models.CharField(max_length=240, blank=True, default="")
    source_path = models.CharField(max_length=255, blank=True, default="/blog")
    visitor_key = models.CharField(max_length=64, blank=True, default="")
    unsubscribed_at = models.DateTimeField(null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["email"], name="uniq_newsletter_email"),
        ]


class ContentSeoRedirect(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    from_path = models.CharField(max_length=255, unique=True)
    to_path = models.CharField(max_length=255)
    http_status = models.PositiveSmallIntegerField(default=301)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["from_path"]


class ContentEditorialMedia(models.Model):
    """Public editorial assets — stored under content/editorial/, never private Morf paths."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    folder = models.CharField(max_length=64, default="general", db_index=True)
    original_filename = models.CharField(max_length=255, blank=True, default="")
    storage_path = models.CharField(max_length=320, unique=True)
    mime_type = models.CharField(max_length=96, blank=True, default="")
    byte_size = models.PositiveIntegerField(default=0)
    width = models.PositiveIntegerField(default=0)
    height = models.PositiveIntegerField(default=0)
    alt_text = models.CharField(max_length=240, blank=True, default="")
    caption = models.CharField(max_length=500, blank=True, default="")
    copyright_notice = models.CharField(max_length=240, blank=True, default="")
    license = models.CharField(max_length=120, blank=True, default="")
    is_archived = models.BooleanField(default=False, db_index=True)
    created_by_admin_id = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["folder", "-created_at"], name="ct_ed_media_folder_idx"),
        ]


class ContentEditorialMediaUsage(models.Model):
    class UsageField(models.TextChoices):
        COVER = "cover", "Cover"
        BODY = "body", "Body"
        OTHER = "other", "Other"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    media = models.ForeignKey(
        ContentEditorialMedia,
        on_delete=models.CASCADE,
        related_name="usages",
    )
    article = models.ForeignKey(
        SeoArticle,
        on_delete=models.CASCADE,
        related_name="media_usages",
    )
    field = models.CharField(max_length=16, choices=UsageField.choices, default=UsageField.OTHER)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["media", "article", "field"],
                name="uniq_editorial_media_usage",
            ),
        ]


class SeoArticleDailyAggregate(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    article = models.ForeignKey(
        SeoArticle,
        on_delete=models.CASCADE,
        related_name="daily_aggregates",
    )
    metric_date = models.DateField(db_index=True)
    page_views = models.PositiveIntegerField(default=0)
    unique_visitors = models.PositiveIntegerField(default=0)
    helpful_votes = models.PositiveIntegerField(default=0)
    not_helpful_votes = models.PositiveIntegerField(default=0)
    bookmarks = models.PositiveIntegerField(default=0)
    synced_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["article", "metric_date"],
                name="uniq_article_daily_aggregate",
            ),
        ]
        indexes = [
            models.Index(fields=["metric_date", "article"], name="ct_article_daily_date_idx"),
        ]


class SeoArticleDailyVisit(models.Model):
    """Privacy-conscious dedupe: one counted view per visitor_key per article per day."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    article = models.ForeignKey(SeoArticle, on_delete=models.CASCADE, related_name="daily_visits")
    metric_date = models.DateField(db_index=True)
    visitor_key = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["article", "metric_date", "visitor_key"],
                name="uniq_article_daily_visit",
            ),
        ]