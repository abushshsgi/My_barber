from django.urls import path

from product_guides.admin_views import (
    AdminGuideDetailView,
    AdminGuideListView,
    AdminGuidePublishView,
    AdminGuideUpsertView,
)

urlpatterns = [
    path("", AdminGuideListView.as_view()),
    path("upsert/", AdminGuideUpsertView.as_view()),
    path("<uuid:guide_id>/", AdminGuideDetailView.as_view()),
    path("<uuid:guide_id>/publish/", AdminGuidePublishView.as_view()),
]