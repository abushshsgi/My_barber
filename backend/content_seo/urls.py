from django.urls import path

from content_seo.public_engagement import (
    ContentNewsletterSubscribeView,
    SeoArticleBookmarkView,
    SeoArticleFeedbackView,
)
from content_seo.views import (
    ContentEditorialAuthorDetailView,
    ContentEditorialAuthorListView,
    ContentRssFeedView,
    SeoArticleCategoriesView,
    SeoArticleDetailView,
    SeoArticleListView,
)

urlpatterns = [
    path("articles/", SeoArticleListView.as_view()),
    path("articles/categories/", SeoArticleCategoriesView.as_view()),
    path("articles/<slug:slug>/", SeoArticleDetailView.as_view()),
    path("articles/<slug:slug>/feedback/", SeoArticleFeedbackView.as_view()),
    path("articles/<slug:slug>/bookmark/", SeoArticleBookmarkView.as_view()),
    path("authors/", ContentEditorialAuthorListView.as_view()),
    path("authors/<slug:slug>/", ContentEditorialAuthorDetailView.as_view()),
    path("newsletter/subscribe/", ContentNewsletterSubscribeView.as_view()),
    path("feed.xml", ContentRssFeedView.as_view()),
]