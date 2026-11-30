from django.contrib import admin

from content_seo.models import SeoArticle, SeoValidationRun


@admin.register(SeoArticle)
class SeoArticleAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "slug",
        "locale",
        "category",
        "status",
        "workflow_status",
        "author",
        "published_at",
        "updated_at",
    )
    list_filter = ("status", "workflow_status", "locale", "category")
    search_fields = ("title", "slug", "excerpt")
    prepopulated_fields = {"slug": ("title",)}
    readonly_fields = ("created_at", "updated_at")


@admin.register(SeoValidationRun)
class SeoValidationRunAdmin(admin.ModelAdmin):
    list_display = ("article", "article_content_revision", "passed", "error_count", "created_at")
    list_filter = ("passed",)