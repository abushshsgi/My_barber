export type ReleaseNotesSectionKey = "features" | "improvements" | "fixes";

export type ParsedReleaseNotes = {
  intro: string;
  sections: Partial<Record<ReleaseNotesSectionKey, string[]>>;
};

const HEADING_ALIASES: Record<ReleaseNotesSectionKey, string[]> = {
  features: [
    "features",
    "new features",
    "what's new",
    "new",
    "yangi imkoniyatlar",
    "yangiliklar",
    "yangi",
    "новые возможности",
    "новое",
    "что нового",
  ],
  improvements: [
    "improvements",
    "improved",
    "enhancements",
    "yaxshilanishlar",
    "yaxshilandi",
    "улучшения",
  ],
  fixes: ["fixes", "bug fixes", "fixed", "tuzatishlar", "xatolar tuzatildi", "исправления", "исправлено"],
};

function sectionFor(heading: string): ReleaseNotesSectionKey | null {
  const norm = heading
    .replace(/^#+\s*/, "")
    .replace(/[:：]\s*$/, "")
    .trim()
    .toLowerCase();
  for (const key of Object.keys(HEADING_ALIASES) as ReleaseNotesSectionKey[]) {
    if (HEADING_ALIASES[key].includes(norm)) return key;
  }
  return null;
}

/** Splits a markdown-ish changelog body into intro + localized feature/improvement/fix lists. */
export function parseReleaseNotesBody(body: string): ParsedReleaseNotes {
  const result: ParsedReleaseNotes = { intro: "", sections: {} };
  const introLines: string[] = [];
  let current: ReleaseNotesSectionKey | null = null;

  for (const raw of String(body ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;

    const isHeading = /^#{1,6}\s+/.test(line) || (/[:：]$/.test(line) && !/^[-*•]/.test(line));
    if (isHeading) {
      const key = sectionFor(line);
      if (key) {
        current = key;
        result.sections[key] ??= [];
        continue;
      }
    }

    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (current) {
      const text = (bullet ? bullet[1] : line).trim();
      if (text) result.sections[current]!.push(text);
    } else {
      introLines.push(bullet ? bullet[1].trim() : line);
    }
  }

  result.intro = introLines.join("\n");
  return result;
}
