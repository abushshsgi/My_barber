from content_seo.models import ContentAiJob, SeoArticle


def mark_article_ai_jobs_stale(article: SeoArticle) -> None:
    ContentAiJob.objects.filter(article=article, is_stale=False).update(is_stale=True)