import fs from "node:fs";
import path from "node:path";

const mobileRoot = path.join(__dirname, "..", "..");
const controls = path.join(mobileRoot, "src/components/auth/AuthControls.tsx");
const flow = path.join(mobileRoot, "src/components/auth/AuthFlow.tsx");

describe("auth login layout regressions", () => {
  it("shows centered logo, editorial back nav, and uz phone prefix", () => {
    const src = fs.readFileSync(controls, "utf8");
    expect(src).toContain("NativeBackButton");
    expect(src).not.toContain("setAppLanguage");
    expect(src).toContain("FlagUzbekistan");
    expect(src).toContain("+998");
    expect(src).not.toContain("chevron-down");
    expect(src).toContain("SafeAreaView");
    expect(src).toContain("useAuthLandingTopInset");
    expect(src).toContain("AuthEditorialStage");
    expect(src).toContain("AuthHeading");
  });

  it("drops country picker modal from the auth flow", () => {
    const src = fs.readFileSync(flow, "utf8");
    expect(src).not.toContain("countryOpen");
    expect(src).not.toContain("onCountryPress");
    expect(src).toContain("useAuthLandingTopInset");
    expect(src).toContain("useAuthLandingShellMinHeight");
    expect(src).toContain("BackHandler");
    expect(src).toContain("AuthEditorialStage");
    expect(src).toContain("AuthFormShell");
    expect(src).toContain("AuthTermsCheckbox");
  });
});