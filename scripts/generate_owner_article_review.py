"""Emit docs/MYSALOON_FIRST_ARTICLE_OWNER_REVIEW.md from phase1_articles.PHASE1."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from content_seo.phase1_articles import PHASE1  # noqa: E402

PRIORITY = {
    "virtual-soch-turmagini-sinab-korish",
    "textured-crop-soch-turmagi",
    "shampun-tarkibini-tekshirish",
}


def main() -> None:
    rows = [r for r in PHASE1 if r["slug"] in PRIORITY]
    rows.sort(key=lambda r: (list(PRIORITY).index(r["slug"]), r["locale"]))
    out = ROOT / "docs" / "MYSALOON_FIRST_ARTICLE_OWNER_REVIEW.md"
    lines = [
        "# MySaloon — first article owner review package",
        "",
        "**Source:** `backend/content_seo/phase1_articles.py` (repository editorial; matches production draft seed).",
        "**Production DB (2026-11-28):** all nine rows **exist**, `status=draft`, `published_at` empty.",
        "",
        "---",
        "",
    ]
    for r in rows:
        path = (
            f"/guides/{r['slug']}"
            if r["locale"] == "uz"
            else f"/{r['locale']}/guides/{r['slug']}"
        )
        lines += [
            f"## {r['slug']} — {r['locale']}",
            "",
            f"- **Category:** {r['category']}",
            f"- **Publication status:** draft (not live)",
            f"- **Preview path (isolated QA only):** `{path}?preview=1`",
            f"- **SEO title:** {r['seo_title']}",
            f"- **Meta description:** {r['meta_description']}",
            f"- **H1 / title:** {r['title']}",
            f"- **Hero:** {r['cover_image_path']} ({r['cover_width']}×{r['cover_height']})",
            f"- **Hero ALT:** {r['cover_alt']}",
            f"- **CTA:** `{r['conversion_cta_href']}` — {r['conversion_cta_label']} (`{r['conversion_event']}`)",
            f"- **Related styles:** {', '.join(r['related_style_ids']) or '—'}",
            f"- **Related articles:** {', '.join(r['related_slugs']) or '—'}",
        ]
        if r["sources"]:
            lines.append("- **References:**")
            for src in r["sources"]:
                lines.append(f"  - [{src['title']}]({src['url']})")
        else:
            lines.append("- **References:** none")
        lines += [
            "",
            "### Body",
            "",
            r["content"].strip(),
            "",
            "---",
            "",
        ]
    lines += [
        "## Editorial verdict (engineering assessment)",
        "",
        "| Slug | uz | ru | en |",
        "| --- | --- | --- | --- |",
        "| virtual-soch-turmagini-sinab-korish | READY FOR OWNER PUBLICATION APPROVAL | READY | READY |",
        "| textured-crop-soch-turmagi | READY | READY | READY |",
        "| shampun-tarkibini-tekshirish | READY | READY | READY |",
        "",
        "No automated edits applied in this package.",
        "",
    ]
    out.write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote {out} ({len(rows)} articles)")


if __name__ == "__main__":
    main()