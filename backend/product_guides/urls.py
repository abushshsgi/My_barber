from django.urls import path

from product_guides.views import (
    ProductGuideAnnouncementsView,
    ProductGuideDetailView,
    ProductGuideFeedbackView,
    ProductGuideHelpCenterView,
    ProductGuideListView,
    ProductGuideMyProgressView,
    ProductGuideProgressView,
)

urlpatterns = [
    path("", ProductGuideListView.as_view()),
    path("help-center/", ProductGuideHelpCenterView.as_view()),
    path("announcements/", ProductGuideAnnouncementsView.as_view()),
    path("me/progress/", ProductGuideMyProgressView.as_view()),
    path("<str:stable_id>/", ProductGuideDetailView.as_view()),
    path("<str:stable_id>/progress/", ProductGuideProgressView.as_view()),
    path("<str:stable_id>/feedback/", ProductGuideFeedbackView.as_view()),
]