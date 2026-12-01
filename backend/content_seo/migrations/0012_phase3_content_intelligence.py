# Generated manually for Phase 3 Content Studio Intelligence

import uuid

from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("content_seo", "0011_seoarticle_approved_at"),
    ]

    operations = [
        migrations.AddField(
            model_name="contentaijob",
            name="progress_percent",
            field=models.PositiveSmallIntegerField(default=0),
        ),
        migrations.AddField(
            model_name="contentaijob",
            name="progress_message",
            field=models.CharField(blank=True, default="", max_length=200),
        ),
        migrations.AddField(
            model_name="contentaijob",
            name="retry_count",
            field=models.PositiveSmallIntegerField(default=0),
        ),
        migrations.AddField(
            model_name="contentaijob",
            name="max_retries",
            field=models.PositiveSmallIntegerField(default=3),
        ),
        migrations.AddField(
            model_name="contentaijob",
            name="started_at",
            field=models.DateTimeField(blank=True, db_index=True, null=True),
        ),
        migrations.AddField(
            model_name="contentaijob",
            name="budget_reserved_usd",
            field=models.DecimalField(decimal_places=6, default=0, max_digits=10),
        ),
        migrations.AddField(
            model_name="contentaijob",
            name="lease_expires_at",
            field=models.DateTimeField(blank=True, db_index=True, null=True),
        ),
        migrations.AddField(
            model_name="contentaijob",
            name="billing_settled",
            field=models.BooleanField(db_index=True, default=False),
        ),
        migrations.AlterField(
            model_name="contentaijob",
            name="operation",
            field=models.CharField(
                choices=[
                    ("editorial_review", "Editorial review"),
                    ("generate_draft", "Generate draft"),
                    ("generate_outline", "Generate outline"),
                    ("generate_section", "Generate section"),
                    ("rewrite", "Rewrite"),
                    ("expand", "Expand"),
                    ("summarize", "Summarize"),
                    ("internal_links", "Internal links"),
                    ("translate", "Translate"),
                    ("seo_assist", "SEO assist"),
                    ("generate_headline", "Generate headline"),
                    ("generate_description", "Generate description"),
                    ("ad_copy", "Advertising copy"),
                    ("content_brief", "Content brief"),
                ],
                db_index=True,
                max_length=32,
            ),
        ),
        migrations.CreateModel(
            name="BrandKnowledgeEntry",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                (
                    "category",
                    models.CharField(
                        choices=[
                            ("company", "Company"),
                            ("product", "Product"),
                            ("feature", "Feature"),
                            ("terminology", "Terminology"),
                            ("voice", "Voice and tone"),
                            ("audience", "Target audience"),
                            ("claim_approved", "Approved claim"),
                            ("claim_prohibited", "Prohibited claim"),
                            ("guideline", "Content guideline"),
                        ],
                        db_index=True,
                        max_length=32,
                    ),
                ),
                ("key", models.CharField(db_index=True, max_length=96)),
                (
                    "locale",
                    models.CharField(
                        blank=True,
                        choices=[("uz", "Uzbek"), ("ru", "Russian"), ("en", "English"), ("", "All")],
                        default="",
                        max_length=8,
                    ),
                ),
                ("title", models.CharField(blank=True, default="", max_length=200)),
                ("body", models.TextField()),
                ("version", models.PositiveIntegerField(default=1),
                ),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("draft", "Draft"),
                            ("pending_approval", "Pending approval"),
                            ("approved", "Approved"),
                            ("archived", "Archived"),
                        ],
                        db_index=True,
                        default="draft",
                        max_length=24,
                    ),
                ),
                ("approved_at", models.DateTimeField(blank=True, null=True)),
                ("approved_by_admin_id", models.PositiveIntegerField(blank=True, null=True)),
                ("created_by_admin_id", models.PositiveIntegerField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "ordering": ["category", "key", "-version"],
            },
        ),
        migrations.CreateModel(
            name="ContentSocialDraft",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                (
                    "platform",
                    models.CharField(
                        choices=[
                            ("instagram_post", "Instagram post"),
                            ("instagram_story", "Instagram Story"),
                            ("instagram_reels", "Instagram Reels script"),
                            ("telegram", "Telegram"),
                            ("tiktok", "TikTok script"),
                            ("ad_campaign", "Ad campaign"),
                            ("product_announcement", "Product announcement"),
                            ("educational", "Educational"),
                        ],
                        db_index=True,
                        max_length=32,
                    ),
                ),
                (
                    "locale",
                    models.CharField(
                        choices=[("uz", "Uzbek"), ("ru", "Russian"), ("en", "English")],
                        default="uz",
                        max_length=8,
                    ),
                ),
                ("title", models.CharField(blank=True, default="", max_length=200)),
                ("body", models.TextField(blank=True, default="")),
                ("template_key", models.CharField(blank=True, default="", max_length=64)),
                (
                    "workflow_status",
                    models.CharField(
                        choices=[
                            ("draft", "Draft"),
                            ("review", "In review"),
                            ("approved", "Approved"),
                            ("archived", "Archived"),
                        ],
                        db_index=True,
                        default="draft",
                        max_length=16,
                    ),
                ),
                ("brand_snapshot", models.JSONField(blank=True, default=dict)),
                ("revision_history", models.JSONField(blank=True, default=list)),
                ("linked_article_id", models.UUIDField(blank=True, db_index=True, null=True),
                ),
                ("ai_job_id", models.UUIDField(blank=True, db_index=True, null=True)),
                ("created_by_admin_id", models.PositiveIntegerField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={"ordering": ["-updated_at"]},
        ),
        migrations.CreateModel(
            name="ContentCreativeJob",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                (
                    "purpose",
                    models.CharField(
                        choices=[
                            ("article_cover", "Article cover"),
                            ("social_graphic", "Social graphic"),
                            ("ad_creative", "Ad creative"),
                            ("blog_illustration", "Blog illustration"),
                        ],
                        db_index=True,
                        max_length=32,
                    ),
                ),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("queued", "Queued"),
                            ("running", "Running"),
                            ("completed", "Completed"),
                            ("failed", "Failed"),
                            ("cancelled", "Cancelled"),
                        ],
                        db_index=True,
                        default="queued",
                        max_length=16,
                    ),
                ),
                ("provider", models.CharField(default="runware", max_length=32)),
                ("model_name", models.CharField(blank=True, default="", max_length=120)),
                ("aspect_ratio", models.CharField(default="16:9", max_length=16)),
                ("prompt", models.TextField(blank=True, default="")),
                ("confirmed_at", models.DateTimeField(blank=True, null=True)),
                ("confirmed_by_admin_id", models.PositiveIntegerField(blank=True, null=True)),
                ("result_media_path", models.CharField(blank=True, default="", max_length=320)),
                ("estimated_cost_usd", models.DecimalField(decimal_places=6, default=0, max_digits=10),
                ),
                ("error_message", models.TextField(blank=True, default="")),
                ("article_id", models.UUIDField(blank=True, db_index=True, null=True)),
                ("created_by_admin_id", models.PositiveIntegerField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("completed_at", models.DateTimeField(blank=True, null=True)),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="ContentTranslationMemoryEntry",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("source_locale", models.CharField(max_length=8)),
                ("target_locale", models.CharField(max_length=8)),
                ("source_text", models.TextField()),
                ("source_hash", models.CharField(db_index=True, max_length=64)),
                ("target_text", models.TextField()),
                ("is_approved", models.BooleanField(db_index=True, default=False)),
                ("approved_by_admin_id", models.PositiveIntegerField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
            ],
            options={
                "ordering": ["-created_at"],
                "constraints": [
                    models.UniqueConstraint(
                        fields=["source_hash", "target_locale"],
                        name="uniq_translation_memory",
                    )
                ],
            },
        ),
        migrations.CreateModel(
            name="SeoAnalyticsSyncRun",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                (
                    "provider",
                    models.CharField(
                        choices=[("gsc", "Google Search Console"), ("ga4", "Google Analytics 4")],
                        db_index=True,
                        max_length=8,
                    ),
                ),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("started", "Started"),
                            ("success", "Success"),
                            ("failed", "Failed"),
                        ],
                        db_index=True,
                        default="started",
                        max_length=16,
                    ),
                ),
                ("rows_ingested", models.PositiveIntegerField(default=0)),
                ("error_message", models.TextField(blank=True, default="")),
                ("started_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("finished_at", models.DateTimeField(blank=True, null=True)),
            ],
            options={"ordering": ["-started_at"]},
        ),
        migrations.AddConstraint(
            model_name="brandknowledgeentry",
            constraint=models.UniqueConstraint(
                fields=["category", "key", "locale", "version"],
                name="uniq_brand_knowledge_version",
            ),
        ),
    ]