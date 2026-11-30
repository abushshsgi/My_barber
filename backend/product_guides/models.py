import uuid

from django.conf import settings
from django.db import models


class Guide(models.Model):
    class Audience(models.TextChoices):
        USER = "user", "User web"
        ADMIN = "admin", "Admin"
        BARBER = "barber", "Barber"
        MOBILE = "mobile", "Mobile"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    stable_id = models.SlugField(max_length=96, unique=True, db_index=True)
    audience = models.CharField(max_length=16, choices=Audience.choices, db_index=True)
    category = models.CharField(max_length=64, blank=True, default="", db_index=True)
    route_patterns = models.JSONField(default=list, blank=True)
    feature_conditions = models.JSONField(default=dict, blank=True)
    role_visibility = models.JSONField(
        default=list,
        blank=True,
        help_text="Admin capability slugs; empty = all with academy access",
    )
    sort_order = models.IntegerField(default=0)
    is_enabled = models.BooleanField(default=True, db_index=True)
    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.DRAFT,
        db_index=True,
    )
    published_version = models.ForeignKey(
        "GuideVersion",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["sort_order", "stable_id"]

    def __str__(self) -> str:
        return self.stable_id


class GuideVersion(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    guide = models.ForeignKey(Guide, on_delete=models.CASCADE, related_name="versions")
    version_number = models.PositiveIntegerField()
    notes = models.CharField(max_length=240, blank=True, default="")
    created_by_admin_id = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-version_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["guide", "version_number"],
                name="uniq_guide_version_number",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.guide.stable_id} v{self.version_number}"


class GuideTranslation(models.Model):
    class Locale(models.TextChoices):
        UZ = "uz", "Uzbek"
        RU = "ru", "Russian"
        EN = "en", "English"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    version = models.ForeignKey(GuideVersion, on_delete=models.CASCADE, related_name="translations")
    locale = models.CharField(max_length=8, choices=Locale.choices)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, default="")
    completion_message = models.CharField(max_length=240, blank=True, default="")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["version", "locale"], name="uniq_guide_version_locale"),
        ]


class GuideStep(models.Model):
    class StepKind(models.TextChoices):
        WELCOME = "welcome", "Welcome card"
        SPOTLIGHT = "spotlight", "Spotlight"
        TOOLTIP = "tooltip", "Tooltip"
        ROUTE = "route", "Route transition"
        DRAWER = "drawer", "Drawer"
        COMPLETION = "completion", "Completion"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    version = models.ForeignKey(GuideVersion, on_delete=models.CASCADE, related_name="steps")
    stable_step_id = models.SlugField(max_length=96)
    sort_order = models.PositiveIntegerField(default=0)
    step_kind = models.CharField(max_length=16, choices=StepKind.choices, default=StepKind.TOOLTIP)
    target_id = models.CharField(max_length=120, blank=True, default="")
    route_path = models.CharField(max_length=200, blank=True, default="")
    allow_skip = models.BooleanField(default=True)
    meta = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["sort_order", "stable_step_id"]
        constraints = [
            models.UniqueConstraint(
                fields=["version", "stable_step_id"],
                name="uniq_guide_step_stable",
            ),
        ]


class GuideStepTranslation(models.Model):
    class Locale(models.TextChoices):
        UZ = "uz", "Uzbek"
        RU = "ru", "Russian"
        EN = "en", "English"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    step = models.ForeignKey(GuideStep, on_delete=models.CASCADE, related_name="translations")
    locale = models.CharField(max_length=8, choices=Locale.choices)
    title = models.CharField(max_length=200, blank=True, default="")
    body = models.TextField(blank=True, default="")
    primary_cta = models.CharField(max_length=80, blank=True, default="")
    secondary_cta = models.CharField(max_length=80, blank=True, default="")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["step", "locale"], name="uniq_guide_step_locale"),
        ]


class UserGuideProgress(models.Model):
    class ProgressStatus(models.TextChoices):
        IN_PROGRESS = "in_progress", "In progress"
        PAUSED = "paused", "Paused"
        COMPLETED = "completed", "Completed"
        SKIPPED = "skipped", "Skipped"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="guide_progress",
    )
    guide = models.ForeignKey(Guide, on_delete=models.CASCADE, related_name="user_progress")
    version = models.ForeignKey(GuideVersion, on_delete=models.CASCADE, related_name="user_progress")
    status = models.CharField(
        max_length=16,
        choices=ProgressStatus.choices,
        default=ProgressStatus.IN_PROGRESS,
        db_index=True,
    )
    current_step_index = models.PositiveIntegerField(default=0)
    step_state = models.JSONField(default=dict, blank=True)
    last_seen_at = models.DateTimeField(auto_now=True)
    started_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "guide"], name="uniq_user_guide_progress"),
        ]


class GuideCompletion(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="guide_completions",
    )
    guide = models.ForeignKey(Guide, on_delete=models.CASCADE, related_name="completions")
    version = models.ForeignKey(GuideVersion, on_delete=models.CASCADE, related_name="completions")
    completed_at = models.DateTimeField(auto_now_add=True, db_index=True)
    rating = models.PositiveSmallIntegerField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "guide", "version"], name="uniq_guide_completion"),
        ]


class GuideFeedback(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="guide_feedback",
    )
    guide = models.ForeignKey(Guide, on_delete=models.CASCADE, related_name="feedback")
    step = models.ForeignKey(GuideStep, null=True, blank=True, on_delete=models.SET_NULL)
    rating = models.PositiveSmallIntegerField(null=True, blank=True)
    comment = models.CharField(max_length=500, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)


class FeatureAnnouncement(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    stable_id = models.SlugField(max_length=96, unique=True)
    audience = models.CharField(max_length=16, choices=Guide.Audience.choices, db_index=True)
    translations = models.JSONField(default=dict, blank=True)
    starts_at = models.DateTimeField(db_index=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    dismissible = models.BooleanField(default=True)
    linked_guide = models.ForeignKey(
        Guide,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="announcements",
    )
    is_enabled = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["-starts_at"]


class GuideAuditLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    actor_admin_id = models.PositiveIntegerField(null=True, blank=True)
    action = models.CharField(max_length=64, db_index=True)
    guide = models.ForeignKey(Guide, null=True, blank=True, on_delete=models.SET_NULL)
    payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)