"""Published product guide definitions (UZ/RU/EN)."""

from product_guides.models import Guide, GuideStep

LOCALE_CTAS = {
    "uz": {"primary_cta": "Keyingi", "secondary_cta": "O'tkazib yuborish"},
    "ru": {"primary_cta": "Далее", "secondary_cta": "Пропустить"},
    "en": {"primary_cta": "Next", "secondary_cta": "Skip"},
}


def _tr(title_uz: str, title_ru: str, title_en: str, body_uz: str, body_ru: str, body_en: str):
    return {
        "uz": {"title": title_uz, "body": body_uz, **LOCALE_CTAS["uz"]},
        "ru": {"title": title_ru, "body": body_ru, **LOCALE_CTAS["ru"]},
        "en": {"title": title_en, "body": body_en, **LOCALE_CTAS["en"]},
    }


def _guide(
    stable_id: str,
    *,
    audience=Guide.Audience.USER,
    category: str,
    routes: list[str],
    titles: tuple[str, str, str],
    descriptions: tuple[str, str, str],
    steps: list[dict],
    sort_order: int = 0,
    role_visibility: list | None = None,
):
    return {
        "stable_id": stable_id,
        "audience": audience,
        "category": category,
        "route_patterns": routes,
        "sort_order": sort_order,
        "role_visibility": role_visibility or [],
        "translations": {
            "uz": {
                "title": titles[0],
                "description": descriptions[0],
                "completion_message": "Tayyor! Kerak bo'lsa yordam markazidan qayta ko'ring.",
            },
            "ru": {
                "title": titles[1],
                "description": descriptions[1],
                "completion_message": "Готово! При необходимости повторите из центра помощи.",
            },
            "en": {
                "title": titles[2],
                "description": descriptions[2],
                "completion_message": "Done! Replay anytime from the Help Center.",
            },
        },
        "steps": steps,
    }


PRODUCT_GUIDE_SEEDS = [
    _guide(
        "user.welcome.onboarding",
        category="onboarding",
        routes=["/", "/onboarding"],
        sort_order=-10,
        titles=(
            "MySaloon bilan tanishing",
            "Знакомство с MySaloon",
            "Welcome to MySaloon",
        ),
        descriptions=(
            "Platforma, Morf AI, maslahatchi va skaner — qisqa yo'riqnoma.",
            "Краткий тур: платформа, Morf AI, советник и сканер.",
            "A short tour of the platform, Morf AI, advisor, and scanner.",
        ),
        steps=[
            {
                "stable_step_id": "welcome",
                "step_kind": GuideStep.StepKind.WELCOME,
                "translations": _tr(
                    "Xush kelibsiz",
                    "Добро пожаловать",
                    "Welcome",
                    "MySaloon — soch parvarishi, salon topish va AI vositalar bir joyda.",
                    "MySaloon — уход, поиск салонов и AI в одном месте.",
                    "MySaloon — hair care, salon discovery, and AI tools in one place.",
                ),
            },
            {
                "stable_step_id": "morf-intro",
                "step_kind": GuideStep.StepKind.WELCOME,
                "translations": _tr(
                    "Morf AI",
                    "Morf AI",
                    "Morf AI",
                    "Virtual try-on va chat orqali uslublarni sinab ko'ring.",
                    "Пробуйте образы через virtual try-on и чат.",
                    "Try styles with virtual try-on and chat.",
                ),
            },
        ],
    ),
    _guide(
        "user.morf.try-on",
        category="morf",
        routes=["/morf-ai/try-on", "/morf-ai/try-on/*"],
        titles=(
            "Virtual try-on",
            "Виртуальная примерка",
            "Virtual try-on",
        ),
        descriptions=(
            "Surat yuklash, navbat va natijalar bo'yicha qadamlar.",
            "Загрузка фото, очередь и результаты.",
            "Photo upload, queue, and results.",
        ),
        steps=[
            {
                "stable_step_id": "upload",
                "target_id": "morf.try-on.upload",
                "step_kind": GuideStep.StepKind.SPOTLIGHT,
                "translations": _tr(
                    "Surat",
                    "Фото",
                    "Photo",
                    "Yuzingiz aniq ko'rinadigan selfie yuklang. Hech qanday avtomatik to'lov yo'q.",
                    "Загрузите чёткое селфи. Автоматических платежей нет.",
                    "Upload a clear selfie. No automatic charges.",
                ),
            },
            {
                "stable_step_id": "style-pick",
                "target_id": "morf.try-on.styles",
                "step_kind": GuideStep.StepKind.TOOLTIP,
                "translations": _tr(
                    "Uslub tanlash",
                    "Выбор стиля",
                    "Pick a style",
                    "Katalogdan uslub tanlang yoki Explore'dan o'ting.",
                    "Выберите стиль из каталога или Explore.",
                    "Pick a style from the catalog or Explore.",
                ),
            },
            {
                "stable_step_id": "queue",
                "target_id": "morf.try-on.queue",
                "step_kind": GuideStep.StepKind.TOOLTIP,
                "translations": _tr(
                    "Navbat",
                    "Очередь",
                    "Queue",
                    "Generatsiya holatini kuzating; bekor qilish yoki qayta urinish mumkin.",
                    "Следите за статусом; можно отменить или повторить.",
                    "Watch status; cancel or retry when needed.",
                ),
            },
        ],
    ),
    _guide(
        "user.hair-advisor",
        category="parvarish",
        routes=["/morf-ai/hair-care", "/ai-style/care/*"],
        titles=(
            "Soch parvarishi maslahatchisi",
            "Советник по уходу",
            "Hair Advisor",
        ),
        descriptions=(
            "Savol berish, INCI va dalillar bilan tahlil.",
            "Вопросы, INCI и анализ с источниками.",
            "Questions, INCI, and evidence-backed analysis.",
        ),
        steps=[
            {
                "stable_step_id": "ask",
                "step_kind": GuideStep.StepKind.SPOTLIGHT,
                "target_id": "hair-advisor.chat",
                "meta": {"icon": "sparkles", "illustration": "anim-sparkles"},
                "translations": _tr(
                    "Savol",
                    "Вопрос",
                    "Ask",
                    "Muammoingizni oddiy tilda yozing.",
                    "Опишите задачу простым языком.",
                    "Describe your question plainly.",
                ),
            },
            {
                "stable_step_id": "inci",
                "step_kind": GuideStep.StepKind.SPOTLIGHT,
                "target_id": "hair-advisor.inci",
                "meta": {"icon": "flask", "illustration": "anim-flask"},
                "translations": _tr(
                    "INCI",
                    "INCI",
                    "INCI",
                    "Tarkib ro'yxatini yopishtirib ingredient tahlilini oling.",
                    "Вставьте состав для разбора ингредиентов.",
                    "Paste INCI for ingredient analysis.",
                ),
            },
        ],
    ),
    _guide(
        "user.scanner",
        category="parvarish",
        routes=["/morf-ai/ingredient-scanner", "/ai-style/care/ingredient*"],
        titles=(
            "Smart Scanner",
            "Умный сканер",
            "Smart Scanner",
        ),
        descriptions=(
            "Kamera, galereya va qo'lda kiritish.",
            "Камера, галерея и ручной ввод.",
            "Camera, gallery, and manual entry.",
        ),
        steps=[
            {
                "stable_step_id": "camera",
                "step_kind": GuideStep.StepKind.SPOTLIGHT,
                "target_id": "scanner.camera",
                "meta": {"icon": "scan", "illustration": "anim-scan"},
                "translations": _tr(
                    "Kamera",
                    "Камера",
                    "Camera",
                    "Ruxsat bering va shtrix-kodni ramka ichiga joylashtiring.",
                    "Разрешите камеру и поместите штрих-код в рамку.",
                    "Allow camera and align the barcode in frame.",
                ),
            },
        ],
    ),
    _guide(
        "user.explore",
        category="explore",
        routes=["/explore", "/explore/*"],
        titles=(
            "Explore",
            "Explore",
            "Explore",
        ),
        descriptions=(
            "Qidiruv, filtrlar va try-on ga o'tish.",
            "Поиск, фильтры и переход к примерке.",
            "Search, filters, and jump to try-on.",
        ),
        steps=[
            {
                "stable_step_id": "search",
                "step_kind": GuideStep.StepKind.SPOTLIGHT,
                "target_id": "explore.catalog",
                "meta": {"icon": "compass", "illustration": "anim-compass"},
                "translations": _tr(
                    "Qidiruv",
                    "Поиск",
                    "Search",
                    "Uslub yoki toifani qidiring.",
                    "Ищите стиль или категорию.",
                    "Search styles or categories.",
                ),
            },
        ],
    ),
    _guide(
        "admin.academy.intro",
        audience=Guide.Audience.ADMIN,
        category="academy",
        routes=["/admin", "/admin/"],
        sort_order=-5,
        titles=(
            "Admin Academy",
            "Академия админа",
            "Admin Academy",
        ),
        descriptions=(
            "Content Studio, Morf va Parvarish boshqaruvi bo'yicha xavfsiz kirish.",
            "Безопасный старт: Content Studio, Morf и Parvarish.",
            "Safe intro to Content Studio, Morf, and Parvarish admin.",
        ),
        steps=[
            {
                "stable_step_id": "welcome",
                "step_kind": GuideStep.StepKind.WELCOME,
                "translations": _tr(
                    "Admin Academy",
                    "Академия",
                    "Admin Academy",
                    "Demo rejim real ma'lumotni o'zgartirmaydi. AI xarajatlari limitdan oshmaydi.",
                    "Демо не меняет прод-данные. Расходы AI в пределах лимита.",
                    "Demo never mutates production data. AI spend respects limits.",
                ),
            },
        ],
    ),
    _guide(
        "admin.content.studio",
        audience=Guide.Audience.ADMIN,
        category="content",
        routes=["/admin/content", "/admin/content/*"],
        role_visibility=["content.view"],
        titles=(
            "Content Studio",
            "Content Studio",
            "Content Studio",
        ),
        descriptions=(
            "Maqola, AI, tarjima va nashr jarayoni.",
            "Статьи, AI, перевод и публикация.",
            "Articles, AI, translation, and publish workflow.",
        ),
        steps=[
            {
                "stable_step_id": "editor",
                "target_id": "content.editor",
                "translations": _tr(
                    "Muharrir",
                    "Редактор",
                    "Editor",
                    "Avtosave va revisionlar saqlanadi; nashr faqat tasdiqdan keyin.",
                    "Автосохранение и ревизии; публикация после одобрения.",
                    "Autosave and revisions; publish only after approval.",
                ),
            },
        ],
    ),
]