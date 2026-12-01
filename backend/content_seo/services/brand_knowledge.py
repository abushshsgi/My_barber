from __future__ import annotations

from content_seo.models import BrandKnowledgeEntry


def approved_brand_context(*, locale: str = "", limit: int = 4000) -> str:
    qs = BrandKnowledgeEntry.objects.filter(status=BrandKnowledgeEntry.Status.APPROVED).order_by(
        "category", "key", "-version"
    )
    if locale:
        qs = qs.filter(locale__in=["", locale])
    parts: list[str] = []
    size = 0
    for row in qs[:80]:
        block = f"[{row.category}] {row.title or row.key}\n{row.body.strip()}\n"
        if size + len(block) > limit:
            break
        parts.append(block)
        size += len(block)
    return "\n".join(parts)


def seed_verified_brand_knowledge() -> int:
    """Idempotent seed from verified product facts only — no invented stats."""
    rows = [
        (
            BrandKnowledgeEntry.Category.COMPANY,
            "mysaloon_overview",
            "",
            "MySaloon",
            (
                "MySaloon — O'zbekistonda salon va barber xizmatlari bilan "
                "bog'langan platforma. Foydalanuvchilar barber/salon qidirishi, "
                "band qilishi va Morf AI orqali soch turmagini sinab ko'rishi mumkin."
            ),
        ),
        (
            BrandKnowledgeEntry.Category.PRODUCT,
            "morf_tryon",
            "",
            "Morf AI try-on",
            (
                "Morf AI try-on foydalanuvchiga tanlangan uslubni virtual ko'rinishda "
                "sinab ko'rish imkonini beradi. Bu tibbiy maslahat emas."
            ),
        ),
        (
            BrandKnowledgeEntry.Category.PRODUCT,
            "hair_advisor",
            "",
            "Hair Advisor",
            (
                "Hair Advisor soch tipi va mahsulot yorliqlarini o'qishda yordam beradi; "
                "kasallik yoki davolanish haqida da'vo qilmaydi."
            ),
        ),
        (
            BrandKnowledgeEntry.Category.CLAIM_PROHIBITED,
            "no_medical",
            "",
            "Tibbiy da'volar",
            "Tibbiy tashxis, davolanish va yaratilmagan statistikalar ishlatilmasin.",
        ),
        (
            BrandKnowledgeEntry.Category.VOICE,
            "tone",
            "",
            "Ohang",
            "Aniq, do'stona, professional. O'zbek/Rus/Ingliz tiliga mos.",
        ),
    ]
    created = 0
    for category, key, locale, title, body in rows:
        _, was_created = BrandKnowledgeEntry.objects.get_or_create(
            category=category,
            key=key,
            locale=locale,
            version=1,
            defaults={
                "title": title,
                "body": body,
                "status": BrandKnowledgeEntry.Status.APPROVED,
            },
        )
        if was_created:
            created += 1
    return created