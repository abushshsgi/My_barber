from __future__ import annotations

from decimal import Decimal

from django.db import models


class AiProviderModel(models.Model):
    """Supported provider models and validated capabilities."""

    provider = models.CharField(max_length=32, db_index=True)
    model_id = models.CharField(max_length=120, unique=True)
    display_name = models.CharField(max_length=160)
    capabilities = models.JSONField(default=dict, blank=True)
    supported_features = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    notes = models.TextField(blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["provider", "model_id"]

    def __str__(self) -> str:
        return f"{self.provider}:{self.model_id}"


class AiPromptTemplate(models.Model):
    feature_key = models.CharField(max_length=32, db_index=True)
    slug = models.SlugField(max_length=64)
    title = models.CharField(max_length=160)
    description = models.TextField(blank=True, default="")
    ab_enabled = models.BooleanField(default=False)
    ab_traffic_percent_b = models.PositiveSmallIntegerField(default=50)
    active_version = models.ForeignKey(
        "AiPromptVersion",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )
    ab_version_b = models.ForeignKey(
        "AiPromptVersion",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["feature_key", "slug"]
        constraints = [
            models.UniqueConstraint(fields=["feature_key", "slug"], name="uniq_ai_prompt_feature_slug"),
        ]

    def __str__(self) -> str:
        return f"{self.feature_key}/{self.slug}"


class AiPromptVersion(models.Model):
    template = models.ForeignKey(AiPromptTemplate, on_delete=models.CASCADE, related_name="versions")
    version = models.PositiveIntegerField()
    body = models.TextField()
    change_notes = models.TextField(blank=True, default="")
    created_by_admin_id = models.IntegerField(null=True, blank=True)
    is_active = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-version"]
        constraints = [
            models.UniqueConstraint(fields=["template", "version"], name="uniq_ai_prompt_template_version"),
        ]

    def __str__(self) -> str:
        return f"{self.template_id}@v{self.version}"


class AiFeatureBudget(models.Model):
    feature_key = models.CharField(max_length=32, unique=True)
    daily_budget_usd = models.DecimalField(max_digits=12, decimal_places=4, default=Decimal("0"))
    budget_enforce = models.BooleanField(default=False)
    max_concurrent = models.PositiveIntegerField(
        default=0,
        help_text="0 = cheklov yo'q. Parallel generatsiya uchun soft limit.",
    )
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"Budget({self.feature_key})"


class AiGenerationAuditLog(models.Model):
    class Status(models.TextChoices):
        SUCCESS = "success", "Success"
        FAILED = "failed", "Failed"

    usage = models.ForeignKey(
        "ai.AiGenerationUsage",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_logs",
    )
    feature_key = models.CharField(max_length=32, db_index=True)
    provider = models.CharField(max_length=32, blank=True, default="")
    model_id = models.CharField(max_length=120, blank=True, default="")
    prompt_version_id = models.IntegerField(null=True, blank=True)
    ab_variant = models.CharField(max_length=8, blank=True, default="")
    request_summary = models.TextField(blank=True, default="")
    response_summary = models.TextField(blank=True, default="")
    status = models.CharField(max_length=16, choices=Status.choices, db_index=True)
    latency_ms = models.PositiveIntegerField(default=0)
    cost_usd = models.DecimalField(max_digits=12, decimal_places=6, default=Decimal("0"))
    error_redacted = models.CharField(max_length=500, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"AiAudit({self.feature_key}, {self.status})"