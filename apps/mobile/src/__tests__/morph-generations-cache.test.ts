import {
  isMorphGenerationsStale,
  MORPH_GENERATIONS_STALE_MS,
} from "../lib/morph-generations-cache";

describe("morph-generations-cache", () => {
  it("marks missing timestamp as stale", () => {
    expect(isMorphGenerationsStale(null)).toBe(true);
    expect(isMorphGenerationsStale(undefined)).toBe(true);
  });

  it("respects stale window", () => {
    const now = Date.parse("2026-06-01T12:00:00Z");
    const fresh = new Date(now - MORPH_GENERATIONS_STALE_MS + 1000).toISOString();
    const old = new Date(now - MORPH_GENERATIONS_STALE_MS - 1).toISOString();
    expect(isMorphGenerationsStale(fresh, now)).toBe(false);
    expect(isMorphGenerationsStale(old, now)).toBe(true);
  });
});