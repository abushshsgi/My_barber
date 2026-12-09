import fs from "node:fs";
import path from "node:path";

const mobileRoot = path.join(__dirname, "..", "..");
const controls = path.join(mobileRoot, "src/components/auth/AuthControls.tsx");
const flow = path.join(mobileRoot, "src/components/auth/AuthFlow.tsx");

describe("auth login layout regressions", () => {
  it("shows logo-only header and uz phone prefix without language picker", () => {
    const src = fs.readFileSync(controls, "utf8");
    expect(src).not.toContain("NativeBackButton");
    expect(src).not.toContain("setAppLanguage");
    expect(src).toContain("FlagUzbekistan");
    expect(src).toContain("+998");
    expect(src).not.toContain("chevron-down");
    expect(src).toContain("SafeAreaView");
    expect(src).toContain("useAuthLandingTopInset");
  });

  it("drops country picker modal from the auth flow", () => {
    const src = fs.readFileSync(flow, "utf8");
    expect(src).not.toContain("countryOpen");
    expect(src).not.toContain("onCountryPress");
    expect(src).toContain("useAuthLandingTopInset");
    expect(src).toContain("useAuthLandingShellMinHeight");
    expect(src).toContain("BackHandler");
  });
});