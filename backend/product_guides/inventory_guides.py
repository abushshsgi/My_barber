"""Build guide seed specs from docs/mysaloon-function-inventory.json."""

from __future__ import annotations

import json
import re
from pathlib import Path

from product_guides.models import Guide, GuideStep
from product_guides.seed_data import LOCALE_CTAS, _tr

ROOT = Path(__file__).resolve().parents[2]
INVENTORY_PATH = ROOT / "docs" / "mysaloon-function-inventory.json"

SKIP_ROUTE_FRAGMENTS = (
    "dev.",
    "explore-gen",
    "/api/",
    "__",
)
SKIP_EXACT = {"/$locale", "/"}

ICON_BY_SEGMENT: dict[str, str] = {
    "morf-ai": "sparkles",
    "ai-style": "sparkles",
    "booking": "calendar",
    "explore": "compass",
    "wallet": "wallet",
    "auth": "key",
    "profile": "user",
    "settings": "settings",
    "scanner": "scan",
    "ingredient": "flask",
    "salon": "store",
    "barber": "scissors",
    "admin": "shield",
    "content": "file-text",
    "parvarish": "droplet",
    "morph-ai": "cpu",
    "notifications": "bell",
    "subscriptions": "repeat",
    "favorites": "heart",
    "map": "map",
    "support": "life-buoy",
    "help": "book",
    "guides": "book-open",
    "default": "info",
}


def _slugify_route(route: str, audience: str) -> str:
    s = route.strip().lower()
    if audience == Guide.Audience.ADMIN and s.startswith("/admin"):
        s = s[len("/admin") :] or "/"
    if audience == Guide.Audience.BARBER and s.startswith("/barber"):
        s = s[len("/barber") :] or "/"
    s = s.replace("$locale/", "").replace("$", "")
    s = re.sub(r":[^/]+", "*", s)
    s = re.sub(r"[^a-z0-9]+", ".", s).strip(".")
    return s or "home"


def _route_patterns(route: str, audience: str) -> list[str]:
    patterns = [route]
    if "$locale" in route:
        patterns.append(route.replace("/$locale", ""))
        patterns.append(route.replace("$locale/", ""))
    if route.startswith("/admin"):
        patterns.append(f"{route}*")
    elif audience == Guide.Audience.USER:
        patterns.append(f"{route}*")
    return list(dict.fromkeys(p for p in patterns if p))


def _category(route: str) -> str:
    parts = [p for p in route.split("/") if p and not p.startswith("$")]
    if not parts:
        return "general"
    if parts[0] == "admin" and len(parts) > 1:
        return parts[1]
    return parts[0].replace("-", "_")


def _icon(route: str) -> str:
    low = route.lower()
    for key, icon in ICON_BY_SEGMENT.items():
        if key in low:
            return icon
    return ICON_BY_SEGMENT["default"]


def _audience(roles: list[str], route: str) -> str:
    if "admin" in roles or route.startswith("/admin"):
        return Guide.Audience.ADMIN
    if "barber" in roles or route.startswith("/barber"):
        return Guide.Audience.BARBER
    if route.startswith("/mobile") or "mobile" in roles:
        return Guide.Audience.MOBILE
    return Guide.Audience.USER


def _titles(route: str, name: str) -> tuple[str, str, str]:
    label = name.replace(".", " ").replace("$", "").replace("_", " ").strip() or route
    return (
        f"{label} — qo'llanma",
        f"{label} — руководство",
        f"{label} — guide",
    )


def _descriptions(route: str) -> tuple[str, str, str]:
    return (
        f"Ushbu sahifa ({route}) funksiyalari bo'yicha qisqa yo'riqnoma.",
        f"Краткая инструкция по странице {route}.",
        f"Short walkthrough for {route}.",
    )


def _body(route: str, purpose: str) -> tuple[str, str, str]:
    p = purpose if purpose and purpose != "See route module" else "Asosiy funksiyalar va xavfsiz foydalanish."
    return (
        f"Marshrut: {route}. {p} Hech qanday avtomatik to'lov yoki nashr yo'q.",
        f"Маршрут: {route}. {p} Автоплатежей и публикаций нет.",
        f"Route: {route}. {p} No automatic payments or publishing.",
    )


def _spot_step(
    stable_step_id: str,
    target_id: str,
    icon: str,
    *,
    title_uz: str,
    title_ru: str,
    title_en: str,
    body_uz: str,
    body_ru: str,
    body_en: str,
    step_kind: str = GuideStep.StepKind.SPOTLIGHT,
):
    return {
        "stable_step_id": stable_step_id,
        "step_kind": step_kind,
        "target_id": target_id,
        "meta": {"icon": icon},
        "translations": _tr(title_uz, title_ru, title_en, body_uz, body_ru, body_en),
    }


def _interactive_steps(route: str, audience: str, icon: str, body: tuple[str, str, str], titles: tuple[str, str, str]):
    low = route.lower()
    intro = {
        "stable_step_id": "intro",
        "step_kind": GuideStep.StepKind.WELCOME,
        "meta": {"icon": icon, "illustration": f"anim-{icon}"},
        "translations": _tr(titles[0], titles[1], titles[2], body[0], body[1], body[2]),
    }
    done = {
        "stable_step_id": "done",
        "step_kind": GuideStep.StepKind.COMPLETION,
        "meta": {"icon": "check", "illustration": "anim-check"},
        "translations": _tr(
            "Tayyor",
            "Готово",
            "Complete",
            "Qo'llanmani yakunladingiz. Savollar bo'lsa Help Center yoki Support.",
            "Тур завершён. Вопросы — Help Center или Support.",
            "Tour complete. Questions — Help Center or Support.",
        ),
    }
    spotlights: list[dict] = []

    def has(*candidates: str) -> bool:
        return any(c in low for c in candidates)

    if has("try-on", "try_on"):
        spotlights = [
            _spot_step(
                "upload",
                "morf.try-on.upload",
                "sparkles",
                title_uz="Selfie yuklash",
                title_ru="Загрузка селфи",
                title_en="Upload selfie",
                body_uz="Aniq yuz ko‘rinadigan surat tanlang. Avtomatik to‘lov yo‘q.",
                body_ru="Выберите чёткое селфи. Автоплатежей нет.",
                body_en="Pick a clear face photo. No automatic charges.",
            ),
            _spot_step(
                "styles",
                "morf.try-on.styles",
                "sparkles",
                step_kind=GuideStep.StepKind.TOOLTIP,
                title_uz="Uslub tanlash",
                title_ru="Выбор стиля",
                title_en="Pick a style",
                body_uz="Katalogdan uslubni tanlang yoki Explore’dan kiring.",
                body_ru="Выберите стиль в каталоге или через Explore.",
                body_en="Choose a catalog style or open Explore.",
            ),
            _spot_step(
                "queue",
                "morf.try-on.queue",
                "sparkles",
                step_kind=GuideStep.StepKind.TOOLTIP,
                title_uz="Generatsiya navbati",
                title_ru="Очередь генерации",
                title_en="Generation queue",
                body_uz="Holatni kuzating; kerak bo‘lsa bekor qiling yoki qayta urining.",
                body_ru="Следите за статусом; отмена и повтор доступны.",
                body_en="Watch status; cancel or retry when needed.",
            ),
        ]
    elif has("ingredient-scanner", "care/ingredient") or (has("ingredient") and "inci" not in low):
        spotlights = [
            _spot_step(
                "scanner-modes",
                "scanner.modes",
                "scan",
                title_uz="Skaner rejimi",
                title_ru="Режим сканера",
                title_en="Scanner mode",
                body_uz="Shtrix-kod yoki mahsulot surati — ikkalasidan birini tanlang.",
                body_ru="Штрих-код или фото товара — выберите режим.",
                body_en="Barcode or product photo — pick a mode.",
            ),
            _spot_step(
                "scanner-camera",
                "scanner.camera",
                "scan",
                title_uz="Kamera",
                title_ru="Камера",
                title_en="Camera",
                body_uz="Ruxsat bering va kodni ramka ichiga joylashtiring.",
                body_ru="Разрешите камеру и поместите код в рамку.",
                body_en="Allow camera and align the code in frame.",
            ),
            _spot_step(
                "scanner-gallery",
                "scanner.gallery",
                "scan",
                step_kind=GuideStep.StepKind.TOOLTIP,
                title_uz="Galereya",
                title_ru="Галерея",
                title_en="Gallery",
                body_uz="Etiket suratini yuklab, OCR orqali tarkibni o‘qing.",
                body_ru="Загрузите фото этикетки для OCR состава.",
                body_en="Upload a label photo for OCR ingredient read.",
            ),
        ]
    elif has("hair-care", "ai-style/care", "/morf-ai/hair-care") or (has("/care") and "ingredient" not in low):
        spotlights = [
            _spot_step(
                "care-hub",
                "hair-advisor.hub",
                "droplet",
                title_uz="Parvarish markazi",
                title_ru="Центр ухода",
                title_en="Care hub",
                body_uz="Ob-havo, rutin va skanerga shu yerdan o‘tasiz.",
                body_ru="Погода, рутина и сканер — отсюда.",
                body_en="Weather, routine, and scanner start here.",
            ),
            _spot_step(
                "care-scan",
                "hair-advisor.scan",
                "flask",
                title_uz="Ingredient skaner",
                title_ru="Сканер состава",
                title_en="Ingredient scan",
                body_uz="Mahsulotni skanerlab shaxsiy tahlil oling.",
                body_ru="Сканируйте продукт для персонального разбора.",
                body_en="Scan a product for a personal breakdown.",
            ),
            _spot_step(
                "care-chat",
                "hair-advisor.chat",
                "sparkles",
                step_kind=GuideStep.StepKind.TOOLTIP,
                title_uz="Soch holati",
                title_ru="Состояние волос",
                title_en="Hair profile",
                body_uz="Anketa to‘ldirish chat va tavsiyalarni aniqlashtiradi.",
                body_ru="Анкета улучшает чат и рекомендации.",
                body_en="The quiz sharpens chat and recommendations.",
            ),
        ]
    elif has("/explore"):
        spotlights = [
            _spot_step(
                "explore-persona",
                "explore.persona",
                "compass",
                title_uz="Model tanlash",
                title_ru="Выбор модели",
                title_en="Pick a model",
                body_uz="Erkak yoki ayol personajini tanlang — katalog shunga moslashadi.",
                body_ru="Выберите мужскую или женскую модель — каталог подстроится.",
                body_en="Pick a men's or women's persona — the catalog adapts.",
            ),
            _spot_step(
                "explore-catalog",
                "explore.catalog",
                "compass",
                title_uz="Uslub katalogi",
                title_ru="Каталог стилей",
                title_en="Style catalog",
                body_uz="Kartochkadan try-on yoki salon qidiruvga o‘ting.",
                body_ru="С карточки — в try-on или поиск салона.",
                body_en="From a card — open try-on or find a salon.",
            ),
        ]
    elif has("/booking", "bookings"):
        spotlights = [
            _spot_step(
                "booking-slots",
                "booking.slots",
                "calendar",
                title_uz="Vaqt tanlash",
                title_ru="Выбор времени",
                title_en="Pick a time",
                body_uz="Bo‘sh slotni tanlang; tasdiq oldidan to‘lov so‘ralmaydi.",
                body_ru="Выберите слот; оплата до подтверждения не списывается.",
                body_en="Pick a slot; no charge before you confirm.",
            ),
            _spot_step(
                "booking-confirm",
                "booking.confirm",
                "calendar",
                title_uz="Tasdiqlash",
                title_ru="Подтверждение",
                title_en="Confirm",
                body_uz="Xizmat va ustani tekshiring, keyin tasdiqlang.",
                body_ru="Проверьте услугу и мастера, затем подтвердите.",
                body_en="Review service and barber, then confirm.",
            ),
        ]
    elif has("/map"):
        spotlights = [
            _spot_step(
                "map-canvas",
                "map.canvas",
                "map",
                title_uz="Xarita",
                title_ru="Карта",
                title_en="Map",
                body_uz="Yaqin salonlarni xaritada ko‘ring va filtrlang.",
                body_ru="Смотрите салоны на карте и фильтруйте.",
                body_en="See nearby salons on the map and filter.",
            ),
        ]
    elif has("/wallet"):
        spotlights = [
            _spot_step(
                "wallet-balance",
                "wallet.balance",
                "wallet",
                title_uz="Balans",
                title_ru="Баланс",
                title_en="Balance",
                body_uz="To‘ldirish va tranzaksiyalar tarixini shu yerda kuzating.",
                body_ru="Пополнение и история операций — здесь.",
                body_en="Top-ups and transaction history live here.",
            ),
        ]
    elif audience == Guide.Audience.BARBER or low.startswith("/barber"):
        spotlights = [
            _spot_step(
                "barber-nav",
                "barber.nav",
                "scissors",
                title_uz="Navigatsiya",
                title_ru="Навигация",
                title_en="Navigation",
                body_uz="Jadval, bronlar va daromad bo‘limlariga chap menyudan o‘ting.",
                body_ru="Расписание, записи и доход — через левое меню.",
                body_en="Schedule, bookings, and earnings — use the left nav.",
            ),
            _spot_step(
                "barber-workspace",
                "barber.workspace",
                "scissors",
                title_uz="Asosiy maydon",
                title_ru="Рабочая область",
                title_en="Workspace",
                body_uz="Tanlangan bo‘limning asosiy tugmalari shu yerda.",
                body_ru="Основные действия выбранного раздела — здесь.",
                body_en="Primary actions for the current section appear here.",
            ),
        ]
        if "booking" in low or "calendar" in low or "schedule" in low:
            spotlights.append(
                _spot_step(
                    "barber-bookings",
                    "barber.bookings",
                    "calendar",
                    step_kind=GuideStep.StepKind.TOOLTIP,
                    title_uz="Bronlar",
                    title_ru="Записи",
                    title_en="Bookings",
                    body_uz="Yangi bronlar, sessiya va check-in holatini kuzating.",
                    body_ru="Следите за новыми записями, сессией и check-in.",
                    body_en="Track new bookings, sessions, and check-in.",
                )
            )
    elif audience == Guide.Audience.ADMIN or low.startswith("/admin"):
        spotlights = [
            _spot_step(
                "admin-nav",
                "admin.nav",
                "shield",
                title_uz="Admin menyu",
                title_ru="Меню админа",
                title_en="Admin menu",
                body_uz="Content Studio, Morf va Academy bo‘limlariga shu yerdan kiring.",
                body_ru="Content Studio, Morf и Academy — отсюда.",
                body_en="Content Studio, Morf, and Academy — from here.",
            ),
        ]
        if "content" in low:
            spotlights.append(
                _spot_step(
                    "content-editor",
                    "content.editor",
                    "file-text",
                    title_uz="Muharrir",
                    title_ru="Редактор",
                    title_en="Editor",
                    body_uz="Avtosave va revisionlar saqlanadi; nashr faqat tasdiqdan keyin.",
                    body_ru="Автосохранение и ревизии; публикация после одобрения.",
                    body_en="Autosave and revisions; publish only after approval.",
                )
            )
        if "academy" in low or "guide" in low:
            spotlights.append(
                _spot_step(
                    "admin-academy",
                    "admin.academy",
                    "book-open",
                    title_uz="Academy",
                    title_ru="Академия",
                    title_en="Academy",
                    body_uz="Qo‘llanmalarni tahrirlash va nashr qilish (demo rejim xavfsiz).",
                    body_ru="Редактирование и публикация гайдов (демо безопасно).",
                    body_en="Edit and publish guides (demo stays safe).",
                )
            )
    elif audience == Guide.Audience.MOBILE:
        spotlights = [
            {
                "stable_step_id": "mobile-intro-touch",
                "step_kind": GuideStep.StepKind.WELCOME,
                "meta": {"icon": icon, "illustration": f"anim-{icon}"},
                "translations": _tr(
                    "Mobil tur",
                    "Мобильный тур",
                    "Mobile tour",
                    "Quyidagi qadamlar ushbu ekrandagi asosiy funksiyalarni ko‘rsatadi.",
                    "Шаги ниже показывают основные функции экрана.",
                    "The steps below highlight this screen’s core actions.",
                ),
            },
        ]

    if not spotlights:
        spotlights = [
            _spot_step(
                "spotlight-main",
                "page.main",
                icon,
                title_uz="Asosiy panel",
                title_ru="Основная панель",
                title_en="Main panel",
                body_uz="Diqqat qilingan hududda asosiy tugmalar va ma’lumotlar.",
                body_ru="В выделенной области — основные кнопки и данные.",
                body_en="The highlighted area shows primary controls and data.",
            ),
        ]

    return [intro, *spotlights, done]


def should_skip_route(route: str, name: str) -> bool:
    if route in SKIP_EXACT:
        return True
    if any(x in route for x in SKIP_ROUTE_FRAGMENTS):
        return True
    if any(x in name for x in ("dev.", "explore-gen")):
        return True
    return False


def load_inventory() -> list[dict]:
    if not INVENTORY_PATH.is_file():
        return []
    data = json.loads(INVENTORY_PATH.read_text(encoding="utf-8"))
    return list(data.get("items") or [])


def build_inventory_guide_specs() -> list[dict]:
    specs: list[dict] = []
    seen_stable: set[str] = set()
    for row in load_inventory():
        route = (row.get("route") or "").strip()
        name = (row.get("user_facing_name") or "").strip()
        if not route or should_skip_route(route, name):
            continue
        roles = row.get("roles") or ["user"]
        audience = _audience(roles, route)
        slug = _slugify_route(route, audience)
        stable_id = f"{audience}.{slug}"
        if stable_id in seen_stable:
            continue
        seen_stable.add(stable_id)
        purpose = row.get("purpose") or ""
        icon = _icon(route)
        titles = _titles(route, name)
        descriptions = _descriptions(route)
        body = _body(route, purpose)
        specs.append(
            {
                "stable_id": stable_id,
                "audience": audience,
                "category": _category(route),
                "route_patterns": _route_patterns(route, audience),
                "sort_order": 100,
                "role_visibility": [],
                "translations": {
                    "uz": {
                        "title": titles[0],
                        "description": descriptions[0],
                        "completion_message": "Tayyor! Yordam markazidan qayta ochishingiz mumkin.",
                    },
                    "ru": {
                        "title": titles[1],
                        "description": descriptions[1],
                        "completion_message": "Готово! Можно повторить в центре помощи.",
                    },
                    "en": {
                        "title": titles[2],
                        "description": descriptions[2],
                        "completion_message": "Done! Replay from the Help Center anytime.",
                    },
                },
                "steps": _interactive_steps(route, audience, icon, body, titles),
            }
        )
    mobile_keywords = ("morf", "booking", "scanner", "ingredient", "profile", "wallet", "explore")
    mobile_specs: list[dict] = []
    for spec in specs:
        if spec["audience"] != Guide.Audience.USER:
            continue
        route_join = " ".join(spec["route_patterns"])
        if not any(k in route_join for k in mobile_keywords):
            continue
        route_key = (spec["route_patterns"] or [""])[0]
        icon = _icon(route_key)
        titles = (
            spec["translations"]["uz"]["title"],
            spec["translations"]["ru"]["title"],
            spec["translations"]["en"]["title"],
        )
        body = _body(route_key, "")
        mobile = dict(spec)
        mobile["audience"] = Guide.Audience.MOBILE
        mobile["stable_id"] = spec["stable_id"].replace("user.", "mobile.", 1)
        mobile["category"] = f"mobile_{spec['category']}"
        mobile["steps"] = _interactive_steps(route_key, Guide.Audience.MOBILE, icon, body, titles)
        mobile_specs.append(mobile)
    specs.extend(mobile_specs)
    return specs


def all_seed_specs() -> list[dict]:
    from product_guides.seed_data import PRODUCT_GUIDE_SEEDS

    manual_ids = {g["stable_id"] for g in PRODUCT_GUIDE_SEEDS}
    merged = list(PRODUCT_GUIDE_SEEDS)
    for spec in build_inventory_guide_specs():
        if spec["stable_id"] not in manual_ids:
            merged.append(spec)
    return merged