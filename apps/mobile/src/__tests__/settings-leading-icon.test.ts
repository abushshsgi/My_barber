import { isAppIconName } from "../lib/app-icons";

describe("Settings leading icon registry", () => {
  it("treats lock as a Lucide AppIcon name (not literal row text)", () => {
    expect(isAppIconName("lock")).toBe(true);
    expect("lock".length).toBe(4);
  });

  it("rejects unknown short names so they never render as visible text", () => {
    expect(isAppIconName("fake")).toBe(false);
  });
});