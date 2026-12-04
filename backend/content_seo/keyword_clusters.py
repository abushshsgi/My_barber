"""Editorial topic clusters and keyword mapping (v3.5 growth engine)."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class TopicCluster:
    key: str
    primary_slugs: tuple[str, ...]
    keywords_uz: tuple[str, ...]
    keywords_ru: tuple[str, ...]
    keywords_en: tuple[str, ...]
    morf_service: str
    priority: int  # lower = higher priority in publishing queue


TOPIC_CLUSTERS: tuple[TopicCluster, ...] = (
    TopicCluster(
        key="morf-ai-tryon",
        primary_slugs=("virtual-soch-turmagini-sinab-korish",),
        keywords_uz=("soch turmagi sinab ko'rish", "virtual try on", "morf ai", "selfie soch"),
        keywords_ru=("виртуальная прическа", "try-on", "morf ai"),
        keywords_en=("virtual hairstyle try-on", "ai hairstyle", "morf ai"),
        morf_service="try-on",
        priority=1,
    ),
    TopicCluster(
        key="mens-womens-hairstyles",
        primary_slugs=("textured-crop-soch-turmagi",),
        keywords_uz=("erkaklar soch turmaklari", "ayollar soch uslublari", "barber uslublari"),
        keywords_ru=("мужские стрижки", "женские прически"),
        keywords_en=("men's hairstyles", "women's hairstyles", "barber styles"),
        morf_service="explore",
        priority=2,
    ),
    TopicCluster(
        key="hair-care-ingredients",
        primary_slugs=("shampun-tarkibini-tekshirish",),
        keywords_uz=("shampun tarkibi", "soch parvarishi", "ingredient tahlili"),
        keywords_ru=("состав шампуня", "уход за волосами"),
        keywords_en=("shampoo ingredients", "hair care analysis"),
        morf_service="hair-advisor",
        priority=3,
    ),
    TopicCluster(
        key="salon-booking-uz",
        primary_slugs=(),
        keywords_uz=("onlayn barber", "salon bron", "toshkent barber"),
        keywords_ru=("онлайн запись барбер", "салон узбекистан"),
        keywords_en=("online barber booking uzbekistan", "salon appointment"),
        morf_service="booking",
        priority=4,
    ),
    TopicCluster(
        key="mysaloon-media-growth",
        primary_slugs=("mysaloon-media-growth-v3-4",),
        keywords_uz=("mysaloon", "content studio"),
        keywords_ru=("mysaloon",),
        keywords_en=("mysaloon growth",),
        morf_service="",
        priority=10,
    ),
)


def cluster_for_slug(slug: str) -> TopicCluster | None:
    for cluster in TOPIC_CLUSTERS:
        if slug in cluster.primary_slugs:
            return cluster
    return None


def cluster_keywords(cluster: TopicCluster, locale: str) -> tuple[str, ...]:
    loc = (locale or "uz").lower()[:2]
    if loc == "ru":
        return cluster.keywords_ru
    if loc == "en":
        return cluster.keywords_en
    return cluster.keywords_uz