import { parseReleaseNotesBody } from "@mybarber/shared/release-notes";

describe("parseReleaseNotesBody", () => {
  it("parses localized section headings", () => {
    const parsed = parseReleaseNotesBody(`Kirish

## Yangi imkoniyatlar
- Tezroq band qilish

## Tuzatishlar
- Chiqish xatosi`);
    expect(parsed.sections.features?.[0]).toContain("band");
    expect(parsed.sections.fixes?.length).toBe(1);
  });
});