from django.urls import path

from content_seo.ai_admin_views import (
    AdminContentAiIssueActionView,
    AdminContentAiJobsListView,
    AdminContentAiReviewView,
)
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
    path("articles/<uuid:article_id>/ai/review/", AdminContentAiReviewView.as_view()),
    path("articles/<uuid:article_id>/ai/jobs/", AdminContentAiJobsListView.as_view()),
    path("ai/issues/<uuid:issue_id>/action/", AdminContentAiIssueActionView.as_view()),
]