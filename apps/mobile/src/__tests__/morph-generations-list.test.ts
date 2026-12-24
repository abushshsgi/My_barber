import { normalizeMorphGenerations } from "../lib/morph-generations-list";
import type { MorphAiGeneration } from "../api/ai";

function row(partial: Partial<MorphAiGeneration> & Pick<MorphAiGeneration, "id">): MorphAiGeneration {
  return {
    style_id: "s1",
    title: "Look",
    persona_id: "",
    before_url: null,
    after_url: "https://example.com/a.jpg",
    is_favorite: false,
    favorited_at: null,
    created_at: "2026-01-01T00:00:00Z",
    ...partial,
  };
}

describe("normalizeMorphGenerations", () => {
  it("sorts newest first and dedupes by id", () => {
    const input = [
      row({ id: 1, created_at: "2026-01-01T00:00:00Z" }),
      row({ id: 2, created_at: "2026-01-03T00:00:00Z" }),
      row({ id: 1, created_at: "2026-01-02T00:00:00Z", title: "Newer dup" }),
    ];
    const out = normalizeMorphGenerations(input);
    expect(out.map((x) => x.id)).toEqual([2, 1]);
    expect(out.find((x) => x.id === 1)?.title).toBe("Newer dup");
  });

  it("drops rows without any image url", () => {
    const input = [
      row({ id: 1, after_url: null, before_url: null }),
      row({ id: 2, before_url: "https://example.com/b.jpg", after_url: null }),
    ];
    expect(normalizeMorphGenerations(input)).toHaveLength(1);
  });
});