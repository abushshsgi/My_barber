from django.db import migrations, models
import uuid


class Migration(migrations.Migration):

    dependencies = [
        ("content_seo", "0006_content_studio_workflow"),
    ]

    operations = [
        migrations.CreateModel(
            name="SeoValidationRun",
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
                ("article_content_revision", models.PositiveIntegerField(db_index=True)),
                ("error_count", models.PositiveIntegerField(default=0)),
                ("warning_count", models.PositiveIntegerField(default=0)),
                ("passed", models.BooleanField(db_index=True, default=False)),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                (
                    "article",
                    models.ForeignKey(
                        on_delete=models.CASCADE,
                        related_name="seo_validation_runs",
                        to="content_seo.seoarticle",
                    ),
                ),
            ],
            options={
                "ordering": ["-created_at"],
            },
        ),
        migrations.CreateModel(
            name="SeoValidationIssue",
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
                ("code", models.CharField(db_index=True, max_length=64)),
                (
                    "kind",
                    models.CharField(
                        choices=[
                            ("error", "Error"),
                            ("warning", "Warning"),
                            ("recommendation", "Recommendation"),
                        ],
                        db_index=True,
                        max_length=24,
                    ),
                ),
                ("message", models.TextField()),
                ("section", models.CharField(blank=True, default="", max_length=64)),
                ("excerpt", models.CharField(blank=True, default="", max_length=240)),
                (
                    "run",
                    models.ForeignKey(
                        on_delete=models.CASCADE,
                        related_name="issues",
                        to="content_seo.seovalidationrun",
                    ),
                ),
            ],
            options={
                "ordering": ["kind", "code"],
            },
        ),
    ]