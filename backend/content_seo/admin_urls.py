from django.urls import path

from content_seo.ai_admin_views import (
    AdminContentAiIssueActionView,
    AdminContentAiJobApplyView,
    AdminContentAiJobCancelView,
    AdminContentAiJobCreateView,
    AdminContentAiJobsListView,
    AdminContentAiProviderStatusView,
    AdminContentAiReviewView,
)
from content_seo.glossary_views import AdminContentGlossaryListView
from content_seo.seo_analytics_views import AdminContentSeoAnalyticsOverviewView, AdminContentSeoAnalyticsSyncView
from content_seo.admin_views import (
    AdminContentArticleCreateView,
    AdminContentArticleDetailView,
    AdminContentArticleDuplicateView,
    AdminContentArticleGroupListView,
    AdminContentArticlePreviewView,
    AdminContentArticlePublishView,
    AdminContentArticleRevisionRestoreView,
    AdminContentArticleRevisionsView,
    AdminContentArticleSeoRunView,
    AdminContentArticleSeoRunsListView,
    AdminContentArticleSeoView,
    AdminContentArticleUnpublishView,
    AdminContentArticleWorkflowView,
    AdminContentOverviewView,
    AdminContentSlugLocalesView,
)

urlpatterns = [
    path("overview/", AdminContentOverviewView.as_view()),
    path("articles/", AdminContentArticleGroupListView.as_view()),
    path("articles/create/", AdminContentArticleCreateView.as_view()),
    path("articles/<uuid:article_id>/", AdminContentArticleDetailView.as_view()),
    path("articles/<uuid:article_id>/workflow/", AdminContentArticleWorkflowView.as_view()),
    path("articles/<uuid:article_id>/publish/", AdminContentArticlePublishView.as_view()),
    path("articles/<uuid:article_id>/unpublish/", AdminContentArticleUnpublishView.as_view()),
    path("articles/<uuid:article_id>/duplicate/", AdminContentArticleDuplicateView.as_view()),
    path("articles/<uuid:article_id>/revisions/", AdminContentArticleRevisionsView.as_view()),
    path(
        "articles/<uuid:article_id>/revisions/<uuid:revision_id>/restore/",
        AdminContentArticleRevisionRestoreView.as_view(),
    ),
    path("articles/<uuid:article_id>/seo/", AdminContentArticleSeoView.as_view()),
    path("articles/<uuid:article_id>/seo/run/", AdminContentArticleSeoRunView.as_view()),
    path("articles/<uuid:article_id>/seo/runs/", AdminContentArticleSeoRunsListView.as_view()),
    path("articles/<uuid:article_id>/preview/", AdminContentArticlePreviewView.as_view()),
    path("topics/<slug:slug>/locales/", AdminContentSlugLocalesView.as_view()),
    path("analytics/overview/", AdminContentSeoAnalyticsOverviewView.as_view()),
    path("analytics/sync/", AdminContentSeoAnalyticsSyncView.as_view()),
    path("glossary/", AdminContentGlossaryListView.as_view()),
    path("ai/status/", AdminContentAiProviderStatusView.as_view()),
    path("articles/<uuid:article_id>/ai/review/", AdminContentAiReviewView.as_view()),
    path("articles/<uuid:article_id>/ai/jobs/", AdminContentAiJobsListView.as_view()),
    path("articles/<uuid:article_id>/ai/jobs/create/", AdminContentAiJobCreateView.as_view()),
    path("ai/jobs/<uuid:job_id>/cancel/", AdminContentAiJobCancelView.as_view()),
    path("ai/jobs/<uuid:job_id>/apply/", AdminContentAiJobApplyView.as_view()),
    path("ai/issues/<uuid:issue_id>/action/", AdminContentAiIssueActionView.as_view()),
]