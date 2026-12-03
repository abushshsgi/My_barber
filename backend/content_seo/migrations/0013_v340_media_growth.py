from django.db import migrations, models
import django.db.models.deletion
import uuid


class Migration(migrations.Migration):

    dependencies = [
        ("content_seo", "0012_phase3_content_intelligence"),
    ]

    operations = [
        migrations.AddField(
            model_name="seoarticle",
            name="author_slug",
            field=models.SlugField(blank=True, db_index=True, default="", max_length=64),
        ),
        migrations.AddField(
            model_name="seoarticle",
            name="homepage_rank",
            field=models.PositiveSmallIntegerField(db_index=True, default=0),
        ),
        migrations.AddField(
            model_name="seoarticle",
            name="is_featured",
            field=models.BooleanField(db_index=True, default=False),
        ),
        migrations.CreateModel(
            name="ContentEditorialAuthor",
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
                ("slug", models.SlugField(max_length=64, unique=True)),
                ("display_name", models.CharField(max_length=120)),
                ("bio", models.TextField(blank=True, default="")),
                ("avatar_path", models.CharField(blank=True, default="", max_length=255)),
                ("role", models.CharField(blank=True, default="", max_length=64)),
                (
                    "locale",
                    models.CharField(
                        blank=True,
                        choices=[("uz", "Uzbek"), ("ru", "Russian"), ("en", "English")],
                        default="",
                        max_length=8,
                    ),
                ),
                ("is_active", models.BooleanField(db_index=True, default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "ordering": ["display_name"],
            },
        ),
        migrations.CreateModel(
            name="ContentNewsletterSignup",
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
                ("email", models.EmailField(db_index=True, max_length=254)),
                (
                    "locale",
                    models.CharField(
                        choices=[("uz", "Uzbek"), ("ru", "Russian"), ("en", "English")],
                        default="uz",
                        max_length=8,
                    ),
                ),
                ("consent_text", models.CharField(blank=True, default="", max_length=240)),
                ("source_path", models.CharField(blank=True, default="/blog", max_length=255)),
                ("visitor_key", models.CharField(blank=True, default="", max_length=64)),
                ("unsubscribed_at", models.DateTimeField(blank=True, db_index=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
            ],
        ),
        migrations.CreateModel(
            name="ContentSeoRedirect",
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
                ("from_path", models.CharField(max_length=255, unique=True)),
                ("to_path", models.CharField(max_length=255)),
                ("http_status", models.PositiveSmallIntegerField(default=301)),
                ("is_active", models.BooleanField(db_index=True, default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "ordering": ["from_path"],
            },
        ),
        migrations.CreateModel(
            name="SeoArticleBookmark",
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
                ("visitor_key", models.CharField(db_index=True, max_length=64)),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                (
                    "article",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="bookmarks",
                        to="content_seo.seoarticle",
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="article_bookmarks",
                        to="accounts.user",
                    ),
                ),
            ],
        ),
        migrations.CreateModel(
            name="SeoArticleEngagement",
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
                ("visitor_key", models.CharField(db_index=True, max_length=64)),
                (
                    "feedback",
                    models.CharField(
                        blank=True,
                        choices=[("helpful", "Helpful"), ("not_helpful", "Not helpful")],
                        default="",
                        max_length=16,
                    ),
                ),
                ("comment", models.CharField(blank=True, default="", max_length=500)),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                (
                    "article",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="engagements",
                        to="content_seo.seoarticle",
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="article_engagements",
                        to="accounts.user",
                    ),
                ),
            ],
        ),
        migrations.AddConstraint(
            model_name="contentnewslettersignup",
            constraint=models.UniqueConstraint(fields=("email",), name="uniq_newsletter_email"),
        ),
        migrations.AddConstraint(
            model_name="seoarticlebookmark",
            constraint=models.UniqueConstraint(
                fields=("article", "visitor_key"),
                name="uniq_article_bookmark_visitor",
            ),
        ),
        migrations.AddConstraint(
            model_name="seoarticleengagement",
            constraint=models.UniqueConstraint(
                fields=("article", "visitor_key"),
                name="uniq_article_engagement_visitor",
            ),
        ),
    ]