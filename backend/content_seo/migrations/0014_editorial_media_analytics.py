import uuid

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("content_seo", "0013_v340_media_growth"),
    ]

    operations = [
        migrations.CreateModel(
            name="ContentEditorialMedia",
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
                ("folder", models.CharField(db_index=True, default="general", max_length=64)),
                ("original_filename", models.CharField(blank=True, default="", max_length=255)),
                ("storage_path", models.CharField(max_length=320, unique=True)),
                ("mime_type", models.CharField(blank=True, default="", max_length=96)),
                ("byte_size", models.PositiveIntegerField(default=0)),
                ("width", models.PositiveIntegerField(default=0)),
                ("height", models.PositiveIntegerField(default=0)),
                ("alt_text", models.CharField(blank=True, default="", max_length=240)),
                ("caption", models.CharField(blank=True, default="", max_length=500)),
                ("copyright_notice", models.CharField(blank=True, default="", max_length=240)),
                ("license", models.CharField(blank=True, default="", max_length=120)),
                ("is_archived", models.BooleanField(db_index=True, default=False)),
                ("created_by_admin_id", models.PositiveIntegerField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "ordering": ["-created_at"],
                "indexes": [
                    models.Index(fields=["folder", "-created_at"], name="ct_ed_media_folder_idx"),
                ],
            },
        ),
        migrations.CreateModel(
            name="SeoArticleDailyAggregate",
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
                ("metric_date", models.DateField(db_index=True)),
                ("page_views", models.PositiveIntegerField(default=0)),
                ("unique_visitors", models.PositiveIntegerField(default=0)),
                ("helpful_votes", models.PositiveIntegerField(default=0)),
                ("not_helpful_votes", models.PositiveIntegerField(default=0)),
                ("bookmarks", models.PositiveIntegerField(default=0)),
                ("synced_at", models.DateTimeField(auto_now=True)),
                (
                    "article",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="daily_aggregates",
                        to="content_seo.seoarticle",
                    ),
                ),
            ],
        ),
        migrations.CreateModel(
            name="SeoArticleDailyVisit",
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
                ("metric_date", models.DateField(db_index=True)),
                ("visitor_key", models.CharField(max_length=64)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "article",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="daily_visits",
                        to="content_seo.seoarticle",
                    ),
                ),
            ],
        ),
        migrations.CreateModel(
            name="ContentEditorialMediaUsage",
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
                (
                    "field",
                    models.CharField(
                        choices=[("cover", "Cover"), ("body", "Body"), ("other", "Other")],
                        default="other",
                        max_length=16,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                (
                    "article",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="media_usages",
                        to="content_seo.seoarticle",
                    ),
                ),
                (
                    "media",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="usages",
                        to="content_seo.contenteditorialmedia",
                    ),
                ),
            ],
        ),
        migrations.AddConstraint(
            model_name="seoarticledailyaggregate",
            constraint=models.UniqueConstraint(
                fields=("article", "metric_date"),
                name="uniq_article_daily_aggregate",
            ),
        ),
        migrations.AddConstraint(
            model_name="seoarticledailyvisit",
            constraint=models.UniqueConstraint(
                fields=("article", "metric_date", "visitor_key"),
                name="uniq_article_daily_visit",
            ),
        ),
        migrations.AddConstraint(
            model_name="contenteditorialmediausage",
            constraint=models.UniqueConstraint(
                fields=("media", "article", "field"),
                name="uniq_editorial_media_usage",
            ),
        ),
        migrations.AddIndex(
            model_name="seoarticledailyaggregate",
            index=models.Index(fields=["metric_date", "article"], name="ct_article_daily_date_idx"),
        ),
    ]