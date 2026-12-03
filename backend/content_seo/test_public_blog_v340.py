from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APITestCase

from content_seo.models import SeoArticle


class PublicBlogListApiTests(APITestCase):
    def test_paginated_list_when_page_param(self):
        SeoArticle.objects.create(
            slug="blog-test-a",
            locale="uz",
            title="A",
            status=SeoArticle.Status.PUBLISHED,
            published_at=timezone.now(),
        )
        res = self.client.get("/api/v1/content/articles/?locale=uz&page=1&page_size=5")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertIn("results", body)
        self.assertIn("count", body)

    def test_categories_endpoint(self):
        SeoArticle.objects.create(
            slug="blog-cat",
            locale="uz",
            title="Cat",
            category="hair-care",
            status=SeoArticle.Status.PUBLISHED,
            published_at=timezone.now(),
        )
        res = self.client.get("/api/v1/content/articles/categories/?locale=uz")
        self.assertEqual(res.status_code, 200)
        slugs = {row["slug"] for row in res.json()}
        self.assertIn("hair-care", slugs)

    def test_rss_feed(self):
        res = self.client.get("/api/v1/content/feed.xml?locale=uz")
        self.assertEqual(res.status_code, 200)
        self.assertIn("application/rss+xml", res["Content-Type"])
        self.assertIn("<rss", res.content.decode())


class NewsletterSubscribeTests(APITestCase):
    def test_subscribe_requires_email(self):
        res = self.client.post("/api/v1/content/newsletter/subscribe/", {}, format="json")
        self.assertEqual(res.status_code, 400)


class RssBuilderTests(TestCase):
    def test_build_rss_xml_empty_channel(self):
        from content_seo.rss import build_rss_xml

        xml = build_rss_xml(locale="en", site_origin="https://mysaloon.uz")
        self.assertIn("<channel>", xml)