"""Editorial copy for the nine launch SEO drafts (3 topics × UZ/RU/EN). Never auto-publish."""

LAUNCH_SLUGS = (
    "ai-orqali-soch-turmagini-ozgartirish",
    "virtual-soch-turmagini-sinab-korish",
    "erkaklar-soch-turmaklari-katalogi",
)

LAUNCH_COPY: dict[str, dict[str, dict[str, str]]] = {
    "ai-orqali-soch-turmagini-ozgartirish": {
        "uz": {
            "title": "Rasmda soch turmagini AI yordamida o'zgartirish",
            "seo_title": "AI bilan soch turmasini rasmda o'zgartirish | Morf AI",
            "meta_description": "Selfie yuklab, katalogdan uslub tanlang va Morf AI try-on natijasini bir necha soniyada oling.",
            "excerpt": "Morf AI try-on selfie va katalog uslubini birlashtirib, yangi turmakni xavfsiz ko'rish imkonini beradi.",
            "content": (
                "Morf AI try-on orqali salon oldidan yangi uslubni tasvirda sinab ko'rishingiz mumkin.\n\n"
                "1) Selfie yuklang — yuz aniq ko'rinsin.\n"
                "2) Explore yoki katalogdan uslub tanlang.\n"
                "3) Navbat tugagach natijani taqqoslang.\n\n"
                "Bu maqola draft; nashr faqat tasdiqdan keyin. Avtomatik to'lov yo'q."
            ),
        },
        "ru": {
            "title": "Изменение причёски на фото с помощью AI",
            "seo_title": "AI try-on — смена образа на фото | Morf AI",
            "meta_description": "Загрузите селфи, выберите стиль из каталога и получите результат Morf AI за секунды.",
            "excerpt": "Morf AI try-on объединяет селфи и стиль каталога, чтобы безопасно показать новый образ.",
            "content": (
                "С Morf AI try-on можно примерить стиль до визита в салон.\n\n"
                "1) Загрузите чёткое селфи.\n"
                "2) Выберите стиль в Explore или каталоге.\n"
                "3) Сравните результат после генерации.\n\n"
                "Черновик; публикация только после одобрения. Автоплатежей нет."
            ),
        },
        "en": {
            "title": "Change your hairstyle in a photo with AI",
            "seo_title": "AI hairstyle change on photo | Morf AI try-on",
            "meta_description": "Upload a selfie, pick a catalog style, and preview Morf AI try-on in seconds.",
            "excerpt": "Morf AI try-on combines your selfie and a catalog style for a safe preview.",
            "content": (
                "Morf AI try-on lets you preview a style before visiting a salon.\n\n"
                "1) Upload a clear selfie.\n"
                "2) Pick a style from Explore or the catalog.\n"
                "3) Compare the result after generation.\n\n"
                "Draft only; publish after approval. No automatic charges."
            ),
        },
    },
    "virtual-soch-turmagini-sinab-korish": {
        "uz": {
            "title": "Virtual soch turmagini onlayn sinab ko'rish",
            "seo_title": "Virtual soch try-on — onlayn sinov | MySaloon",
            "meta_description": "Salonga bormasdan turib soch uslubingizni Morf AI virtual try-on bilan sinab ko'ring.",
            "excerpt": "Virtual try-on barber qarorini tezlashtiradi: katalog, selfie va taqqoslash bir joyda.",
            "content": (
                "Virtual try-on MySaloon’da Morf AI orqali ishlaydi.\n\n"
                "Katalog filtri, persona tanlash va try-on navbati bitta oqimda.\n"
                "Salon bron qilish alohida — try-on bepul ko‘rish uchun.\n\n"
                "Draft; nashr tasdiqlanmaguncha yashirin."
            ),
        },
        "ru": {
            "title": "Виртуальная примерка причёски онлайн",
            "seo_title": "Виртуальный try-on онлайн | MySaloon",
            "meta_description": "Примерьте стиль с Morf AI без похода в салон.",
            "excerpt": "Виртуальный try-on ускоряет выбор: каталог, селфи и сравнение в одном месте.",
            "content": (
                "Виртуальный try-on работает через Morf AI в MySaloon.\n\n"
                "Фильтры каталога, выбор персонажа и очередь генерации в одном потоке.\n"
                "Запись в салон отдельно — try-on для предпросмотра.\n\n"
                "Черновик до одобрения."
            ),
        },
        "en": {
            "title": "Try a virtual hairstyle online",
            "seo_title": "Virtual hair try-on online | MySaloon",
            "meta_description": "Preview a hairstyle with Morf AI without visiting a salon.",
            "excerpt": "Virtual try-on speeds decisions: catalog, selfie, and compare in one place.",
            "content": (
                "Virtual try-on runs on Morf AI inside MySaloon.\n\n"
                "Catalog filters, persona pick, and the generation queue share one flow.\n"
                "Salon booking is separate — try-on is for preview.\n\n"
                "Draft until editorial approval."
            ),
        },
    },
    "erkaklar-soch-turmaklari-katalogi": {
        "uz": {
            "title": "Erkaklar soch turmaklari katalogi",
            "seo_title": "Erkaklar soch turmaklari — to'liq katalog",
            "meta_description": "Fade, crop, curly va klassik erkak uslublari — 50+ model, har biri try-on bilan.",
            "excerpt": "MySaloon erkaklar katalogi barber uslublarini filtr va try-on bilan taqdim etadi.",
            "content": (
                "Erkaklar katalogida fade, crop, textured va klassik modellar bor.\n\n"
                "Har bir model uchun try-on va salon qidiruv mavjud.\n"
                "Explore persona tanlash katalogni shaxsiylashtiradi.\n\n"
                "Draft — nashr oldidan tekshirilgan."
            ),
        },
        "ru": {
            "title": "Каталог мужских стрижек",
            "seo_title": "Мужские стрижки — полный каталог MySaloon",
            "meta_description": "Fade, crop, curly и классика — 50+ моделей с try-on.",
            "excerpt": "Каталог MySaloon для мужчин: фильтры и try-on для каждого стиля.",
            "content": (
                "В мужском каталоге — fade, crop, textured и классические модели.\n\n"
                "Для каждой — try-on и поиск салона.\n"
                "Персона в Explore персонализирует каталог.\n\n"
                "Черновик до публикации."
            ),
        },
        "en": {
            "title": "Men's haircuts catalog",
            "seo_title": "Men's haircuts — full catalog | MySaloon",
            "meta_description": "Fade, crop, curly, and classics — 50+ styles with try-on.",
            "excerpt": "MySaloon men's catalog delivers barber styles with filters and try-on.",
            "content": (
                "The men's catalog covers fade, crop, textured, and classic cuts.\n\n"
                "Each style links to try-on and salon discovery.\n"
                "Explore personas personalize the grid.\n\n"
                "Draft pending approval."
            ),
        },
    },
}