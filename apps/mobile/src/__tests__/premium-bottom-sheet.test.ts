import fs from "node:fs";
import path from "node:path";

describe("PremiumBottomSheet motion tokens", () => {
  it("matches Minimal Premium sheet spec in source", () => {
    const file = path.join(
      __dirname,
      "../components/ui/PremiumBottomSheet.tsx",
    );
    const src = fs.readFileSync(file, "utf8");
    expect(src).toContain("PREMIUM_SHEET_BACKDROP_OPACITY = 0.35");
    expect(src).toContain("PREMIUM_SHEET_RADIUS_DP = 24");
    expect(src).toContain("duration: 300");
    expect(src).toContain("PREMIUM_SHEET_CLOSE_MS = 220");
  });
});