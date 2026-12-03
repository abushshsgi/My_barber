"""v3.4 editorial draft catalog — draft only, never auto-published."""

LOCALE_BLOCK = dict[str, dict[str, str]]

COVER_REQUIREMENT = (
    "Cover: 16:9 WebP, min 1200×675, brand-safe, no medical claims; ALT required before publish."
)


def _tri(
    uz: dict[str, str],
    ru: dict[str, str],
    en: dict[str, str],
) -> dict[str, LOCALE_BLOCK]:
    for block in (uz, ru, en):
        block.setdefault("excerpt", block["meta_description"][:200])
    return {"uz": uz, "ru": ru, "en": en}


V340_EDITORIAL_DRAFTS: tuple[dict, ...] = (
    {
        "slug": "mysaloon-platform-introduction",
        "category": "mysaloon-news",
        "author_slug": "mysaloon-editorial",
        "locales": _tri(
            {
                "title": "MySaloon platformasi — salon, AI va mijozlar bir joyda",
                "seo_title": "MySaloon platformasi | Rasmiy kirish",
                "meta_description": "MySaloon barberlar, mijozlar va Morf AI xizmatlarini birlashtiradi. Shipped, beta va planned farqi aniq.",
                "content": (
                    f"MySaloon O'zbekistonda salon topish, bron qilish va AI try-on ni birlashtiradi.\n\n"
                    "**Shipped:** salon katalogi, bron oqimi, Morf AI web.\n"
                    "**Beta:** ba'zi analytics ulanishlari.\n"
                    "**Planned:** Media & Growth blog kengaytmasi.\n\n"
                    f"{COVER_REQUIREMENT}\n\nDraft — owner tasdiqlamaguncha nashr qilinmaydi."
                ),
            },
            {
                "title": "Платформа MySaloon — салон, AI и клиенты",
                "seo_title": "Платформа MySaloon | Обзор",
                "meta_description": "MySaloon объединяет барберов, клиентов и Morf AI. Чётко отмечены shipped, beta и planned.",
                "content": "**Shipped:** каталог салонов, бронирование, Morf AI.\n**Beta:** часть analytics без credentials.\n**Planned:** блог v3.4.\n\nЧерновик.",
            },
            {
                "title": "The MySaloon platform — salons, AI, and clients",
                "seo_title": "MySaloon platform overview",
                "meta_description": "How MySaloon connects barbers, clients, and Morf AI — with clear shipped vs planned labels.",
                "content": "**Shipped:** salon catalog, booking, Morf AI web.\n**Beta:** analytics when credentials missing.\n**Planned:** Media & Growth blog.\n\nDraft only.",
            },
        ),
    },
    {
        "slug": "morf-ai-platform-overview",
        "category": "ai-research",
        "author_slug": "mysaloon-editorial",
        "locales": _tri(
            {
                "title": "Morf AI — virtual try-on va AI chat",
                "seo_title": "Morf AI try-on | MySaloon",
                "meta_description": "Selfie, katalog uslublari va try-on navbati. To'lovlar faqat owner sozlamalari bo'yicha.",
                "content": "**Shipped:** try-on, chat, limit ko'rsatkichlari.\n**Beta:** yangi modellar sinovda.\nTo'lovli generatsiya avtomatik yoqilmaydi.\n\nDraft.",
            },
            {
                "title": "Morf AI — виртуальный try-on и чат",
                "seo_title": "Morf AI | MySaloon",
                "meta_description": "Селфи, каталог стилей и очередь try-on. Платные вызовы только по настройкам владельца.",
                "content": "**Shipped:** try-on, чат.\n**Beta:** новые модели.\n\nЧерновик.",
            },
            {
                "title": "Morf AI — virtual try-on and AI chat",
                "seo_title": "Morf AI overview | MySaloon",
                "meta_description": "Selfie upload, catalog styles, and try-on queue. Paid generation is never auto-enabled.",
                "content": "**Shipped:** try-on, chat, usage limits.\n**Beta:** experimental models.\n\nDraft only.",
            },
        ),
    },
    {
        "slug": "hair-advisor-scanner-overview",
        "category": "hair-care",
        "author_slug": "mysaloon-editorial",
        "locales": _tri(
            {
                "title": "Hair Advisor va skaner — tarkibni tushunish",
                "seo_title": "Hair Advisor skaner | MySaloon",
                "meta_description": "Mahsulot tarkibini tahlil qilish. Tibbiy da'vo yo'q — faqat ma'lumot.",
                "content": "**Shipped:** ingredient skaner yo'li.\n**Planned:** kengaytirilgan rekomendatsiyalar.\n\nDraft.",
            },
            {
                "title": "Hair Advisor и сканер состава",
                "seo_title": "Hair Advisor | MySaloon",
                "meta_description": "Разбор состава продукта. Без медицинских заявлений.",
                "content": "**Shipped:** путь сканера.\n\nЧерновик.",
            },
            {
                "title": "Hair Advisor & scanner — understanding ingredients",
                "seo_title": "Hair Advisor scanner | MySaloon",
                "meta_description": "Product ingredient analysis. Informational only — no medical claims.",
                "content": "**Shipped:** ingredient scan flow.\n\nDraft only.",
            },
        ),
    },
    {
        "slug": "mysaloon-academy-overview",
        "category": "guides",
        "author_slug": "mysaloon-editorial",
        "locales": _tri(
            {
                "title": "MySaloon Academy — o'rganish markazi",
                "seo_title": "MySaloon Academy",
                "meta_description": "Barber va mijozlar uchun qisqa darslar va yo'riqnomalar.",
                "content": "**Shipped:** Academy bo'limi admin va user da.\n**Planned:** qo'shimcha kurslar.\n\nDraft.",
            },
            {
                "title": "MySaloon Academy — обучение",
                "seo_title": "MySaloon Academy",
                "meta_description": "Короткие уроки для барберов и клиентов.",
                "content": "**Shipped:** раздел Academy.\n\nЧерновик.",
            },
            {
                "title": "MySaloon Academy — learning hub",
                "seo_title": "MySaloon Academy",
                "meta_description": "Short lessons for barbers and clients.",
                "content": "**Shipped:** Academy section.\n\nDraft only.",
            },
        ),
    },
    {
        "slug": "mysaloon-media-growth-v3-4",
        "category": "product-updates",
        "author_slug": "mysaloon-editorial",
        "locales": _tri(
            {
                "title": "MySaloon Media & Growth v3.4",
                "seo_title": "v3.4 Media & Growth | MySaloon",
                "meta_description": "Public blog, Content Studio, AI Writer, SEO analytics va RSS — draft reliz maqolasi.",
                "content": (
                    "**Shipped (v3.4 RC):** /blog, engagement API, RSS, admin authors/newsletter/featured.\n"
                    "**Beta:** GSC/GA4 credential-dependent dashboards.\n"
                    "**Planned:** to'liq media library UI.\n\n"
                    "Nashr faqat owner ruxsati bilan."
                ),
            },
            {
                "title": "MySaloon Media & Growth v3.4",
                "seo_title": "v3.4 Media & Growth",
                "meta_description": "Публичный блог, Content Studio, AI, RSS — черновик релиза.",
                "content": "**Shipped:** /blog, engagement, RSS.\n\nЧерновик.",
            },
            {
                "title": "MySaloon Media & Growth v3.4",
                "seo_title": "v3.4 Media & Growth release",
                "meta_description": "Public blog, Content Studio, AI Writer, SEO analytics, RSS — draft release article.",
                "content": "**Shipped:** /blog routes, engagement APIs, RSS.\n\nDraft only.",
            },
        ),
    },
)