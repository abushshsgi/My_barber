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
        target = row.get("guide_target") or "page.main"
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
                "steps": [
                    {
                        "stable_step_id": "intro",
                        "step_kind": GuideStep.StepKind.WELCOME,
                        "meta": {"icon": icon, "illustration": f"anim-{icon}"},
                        "translations": _tr(
                            titles[0],
                            titles[1],
                            titles[2],
                            body[0],
                            body[1],
                            body[2],
                        ),
                    },
                    {
                        "stable_step_id": "spotlight-main",
                        "step_kind": GuideStep.StepKind.SPOTLIGHT,
                        "target_id": target,
                        "meta": {"icon": icon},
                        "translations": _tr(
                            "Asosiy panel",
                            "Основная панель",
                            "Main panel",
                            "Diqqat qilingan hududda asosiy tugmalar va ma'lumotlar joylashgan.",
                            "В выделенной области — основные кнопки и данные.",
                            "The highlighted area contains primary controls and data.",
                        ),
                    },
                    {
                        "stable_step_id": "done",
                        "step_kind": GuideStep.StepKind.COMPLETION,
                        "meta": {"icon": "check"},
                        "translations": _tr(
                            "Tayyor",
                            "Готово",
                            "Complete",
                            "Qo'llanmani yakunladingiz. Savollar bo'lsa Help Center yoki Support.",
                            "Тур завершён. Вопросы — Help Center или Support.",
                            "Tour complete. Questions — Help Center or Support.",
                        ),
                    },
                ],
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
        mobile = dict(spec)
        mobile["audience"] = Guide.Audience.MOBILE
        mobile["stable_id"] = spec["stable_id"].replace("user.", "mobile.", 1)
        mobile["category"] = f"mobile_{spec['category']}"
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