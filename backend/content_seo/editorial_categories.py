"""Editorial taxonomy for Media & Growth (v3.4)."""

EDITORIAL_CATEGORY_CHOICES: tuple[tuple[str, str], ...] = (
    ("mysaloon-news", "MySaloon News"),
    ("product-updates", "Product Updates"),
    ("ai-research", "AI & Research"),
    ("hair-care", "Hair Care"),
    ("hairstyles", "Hairstyles"),
    ("beauty-trends", "Beauty & Trends"),
    ("business", "Business"),
    ("guides", "Guides"),
    ("engineering", "Engineering"),
    ("customer-stories", "Customer Stories"),
    ("morf-ai", "Morf AI"),
    ("styles", "Styles"),
    ("hair-advisor", "Hair Advisor"),
)

EDITORIAL_CATEGORY_SLUGS = frozenset(slug for slug, _ in EDITORIAL_CATEGORY_CHOICES)