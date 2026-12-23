import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const mobileRoot = path.resolve(__dirname, "../..");
const nativeBack = path.join(mobileRoot, "src/components/ui/NativeBackButton.tsx");

describe("native header and back button standard", () => {
  it("NativeBackButton uses circular 36dp control and header icon size", () => {
    const src = fs.readFileSync(nativeBack, "utf8");
    expect(src).toContain("NATIVE_CIRCLE_HEADER");
    expect(src).toContain('size="header"');
    expect(src).toContain("PressableFeedback");
  });

  it("validate-typography-icons enforces back button rules", () => {
    execFileSync("node", ["scripts/validate-typography-icons.mjs"], {
      cwd: mobileRoot,
      stdio: "pipe",
      encoding: "utf8",
    });
  });
});