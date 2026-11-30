from django.contrib import admin

from product_guides import models


@admin.register(models.Guide)
class GuideAdmin(admin.ModelAdmin):
    list_display = ("stable_id", "audience", "status", "is_enabled", "category")
    search_fields = ("stable_id",)


@admin.register(models.GuideAuditLog)
class GuideAuditLogAdmin(admin.ModelAdmin):
    list_display = ("action", "guide", "created_at")
    readonly_fields = ("created_at",)