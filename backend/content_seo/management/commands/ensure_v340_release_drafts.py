"""Draft release articles for v3.3.0 / v3.3.1 — never auto-publish."""

from django.core.management.base import BaseCommand

from content_seo.models import ContentEditorialAuthor, SeoArticle
from content_seo.seo_launch_nine import LAUNCH_COPY, LAUNCH_SLUGS
from content_seo.v340_content_drafts import V340_EDITORIAL_DRAFTS

V340_DRAFTS: tuple[dict, ...] = (
    {
        "slug": "mysaloon-v3-3-0-admin-experience",
        "category": "product-updates",
        "locales": {
            "uz": {
                "title": "MySaloon v3.3.0 — professional admin tajribasi",
                "seo_title": "MySaloon v3.3.0 admin | Mahsulot yangilanishi",
                "meta_description": "v3.3.0 da Content Studio, AI boshqaruvi va premium admin dizayn tizimi qanday kengaytirilgani.",
                "excerpt": "Shipped: Content Studio hub, AI jobs monitoring, premium section chrome. Beta: kengaytirilgan analytics.",
                "content": (
                    "## Nabarda\n"
                    "**Shipped:** Content Studio overview, AI jobs ekrani, premium AdminSection layout.\n\n"
                    "**Beta:** Ba'zi analytics panellari credential kutadi.\n\n"
                    "**Planned:** v3.4 Media & Growth public blog.\n\n"
                    "Bu maqola draft — avtomatik nashr yo'q."
                ),
            },
            "ru": {
                "title": "MySaloon v3.3.0 — профессиональная админка",
                "seo_title": "MySaloon v3.3.0 | Обновление продукта",
                "meta_description": "Что вошло в v3.3.0: Content Studio, AI-контроль и премиальный UI админки.",
                "excerpt": "Shipped: Content Studio, мониторинг AI jobs. Beta: часть analytics.",
                "content": (
                    "## В релизе\n"
                    "**Shipped:** обзор Content Studio, экран AI jobs, единый chrome секций.\n\n"
                    "**Beta:** панели analytics без подключённых credential.\n\n"
                    "**Planned:** публичный блог v3.4.\n\n"
                    "Черновик, публикация только вручную."
                ),
            },
            "en": {
                "title": "MySaloon v3.3.0 — professional admin experience",
                "seo_title": "MySaloon v3.3.0 product update",
                "meta_description": "What shipped in v3.3.0: Content Studio, AI control, and premium admin design.",
                "excerpt": "Shipped: Content Studio hub and AI jobs. Beta: some analytics panels.",
                "content": (
                    "## In this release\n"
                    "**Shipped:** Content Studio overview, AI jobs UI, shared section chrome.\n\n"
                    "**Beta:** analytics panels when Google credentials are missing.\n\n"
                    "**Planned:** v3.4 Media & Growth blog.\n\n"
                    "Draft only — not auto-published."
                ),
            },
        },
    },
    {
        "slug": "mysaloon-v3-3-1-stabilization",
        "category": "engineering",
        "locales": {
            "uz": {
                "title": "MySaloon v3.3.1 — barqarorlik va ishonchlilik",
                "seo_title": "v3.3.1 stabilizatsiya | MySaloon",
                "meta_description": "v3.3.1 patch: CI tiklanishi, kontent AI worker va SEO integratsiyalari mustahkamlangan.",
                "excerpt": "Shipped: worker qayta tiklash, GSC/GA4 sinxron tarixi. Planned keyingi media reliz.",
                "content": (
                    "**Shipped:** Content AI worker recovery, analytics sync history, regression testlari.\n\n"
                    "**Beta:** yo'q.\n\n"
                    "**Planned:** v3.4.0 Media & Growth.\n\n"
                    "Faqat draft."
                ),
            },
            "ru": {
                "title": "MySaloon v3.3.1 — стабилизация",
                "seo_title": "v3.3.1 stabilization | MySaloon",
                "meta_description": "Патч v3.3.1: восстановление CI, content AI worker и SEO-интеграции.",
                "excerpt": "Shipped: recovery воркера, история sync GSC/GA4.",
                "content": "**Shipped:** восстановление воркера, история синхронизаций.\n\nЧерновик.",
            },
            "en": {
                "title": "MySaloon v3.3.1 — stabilization",
                "seo_title": "v3.3.1 stabilization | MySaloon",
                "meta_description": "Patch v3.3.1: CI recovery, content AI worker hardening, SEO integrations.",
                "excerpt": "Shipped: worker recovery and analytics sync history.",
                "content": "**Shipped:** worker recovery, sync history, regression coverage.\n\nDraft only.",
            },
        },
    },
)


class Command(BaseCommand):
    help = "Ensure v3.4 release draft articles (v3.3.0/v3.3.1) and reuse nine-locale SEO drafts — draft only."

    def handle(self, *args, **options):
        ContentEditorialAuthor.objects.get_or_create(
            slug="mysaloon-editorial",
            defaults={
                "display_name": "MySaloon Editorial",
                "role": "Editorial",
                "bio": "Official MySaloon product and care editorial team.",
                "is_active": True,
            },
        )
        created = 0
        updated = 0
        all_blocks = (*V340_DRAFTS, *V340_EDITORIAL_DRAFTS)
        for block in all_blocks:
            for locale, copy in block["locales"].items():
                obj, was_created = SeoArticle.objects.update_or_create(
                    slug=block["slug"],
                    locale=locale,
                    defaults={
                        **copy,
                        "category": block["category"],
                        "status": SeoArticle.Status.DRAFT,
                        "workflow_status": SeoArticle.WorkflowStatus.DRAFT,
                        "published_at": None,
                        "author": "MySaloon Editorial",
                        "author_slug": block.get("author_slug", "mysaloon-editorial"),
                    },
                )
                if was_created:
                    created += 1
                else:
                    updated += 1
                self.stdout.write(f"{'+' if was_created else '~'} {obj.slug} ({locale})")

        for slug in LAUNCH_SLUGS:
            copies = LAUNCH_COPY.get(slug, {})
            for locale, copy in copies.items():
                obj, was_created = SeoArticle.objects.update_or_create(
                    slug=slug,
                    locale=locale,
                    defaults={
                        **copy,
                        "category": "guides",
                        "status": SeoArticle.Status.DRAFT,
                        "workflow_status": SeoArticle.WorkflowStatus.DRAFT,
                        "published_at": None,
                        "author": "MySaloon Editorial",
                        "author_slug": block.get("author_slug", "mysaloon-editorial"),
                    },
                )
                if was_created:
                    created += 1
                else:
                    updated += 1

        self.stdout.write(self.style.SUCCESS(f"Done — created {created}, updated {updated} (draft only)."))