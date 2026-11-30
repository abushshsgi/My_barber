from django.db import migrations, models
import uuid


class Migration(migrations.Migration):

    dependencies = [
        ("content_seo", "0005_phase1_locale_editorial"),
    ]

    operations = [
        migrations.AddField(
            model_name="seoarticle",
            name="workflow_status",
            field=models.CharField(
                choices=[
                    ("draft", "Draft"),
                    ("in_review", "In review"),
                    ("approved", "Approved"),
                    ("scheduled", "Scheduled"),
                    ("archived", "Archived"),
                ],
                db_index=True,
                default="draft",
                max_length=16,
            ),
        ),
        migrations.AddField(
            model_name="seoarticle",
            name="scheduled_publish_at",
            field=models.DateTimeField(blank=True, db_index=True, null=True),
        ),
        migrations.AddField(
            model_name="seoarticle",
            name="content_revision",
            field=models.PositiveIntegerField(default=1),
        ),
        migrations.AddField(
            model_name="seoarticle",
            name="ai_review_status",
            field=models.CharField(
                choices=[
                    ("none", "None"),
                    ("pending", "Pending"),
                    ("completed", "Completed"),
                ],
                db_index=True,
                default="none",
                max_length=16,
            ),
        ),
        migrations.CreateModel(
            name="SeoArticleRevision",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("revision_number", models.PositiveIntegerField()),
                ("snapshot", models.JSONField(default=dict)),
                ("summary", models.CharField(blank=True, default="", max_length=200)),
                ("created_by_admin_id", models.PositiveIntegerField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                (
                    "article",
                    models.ForeignKey(
                        on_delete=models.CASCADE,
                        related_name="revisions",
                        to="content_seo.seoarticle",
                    ),
                ),
            ],
            options={
                "ordering": ["-revision_number"],
            },
        ),
        migrations.AddConstraint(
            model_name="seoarticlerevision",
            constraint=models.UniqueConstraint(
                fields=("article", "revision_number"),
                name="uniq_seo_article_revision",
            ),
        ),
    ]