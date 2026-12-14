import fs from "node:fs";
import path from "node:path";

const mobileRoot = path.join(__dirname, "..", "..");
const controls = path.join(mobileRoot, "src/components/auth/AuthControls.tsx");
const flow = path.join(mobileRoot, "src/components/auth/AuthFlow.tsx");
const landing = path.join(mobileRoot, "src/components/auth/AuthLanding.tsx");

describe("auth login layout regressions", () => {
  it("shows centered logo, editorial back nav, and uz phone prefix", () => {
    const src = fs.readFileSync(controls, "utf8");
    expect(src).toContain("NativeBackButton");
    expect(src).not.toContain("setAppLanguage");
    expect(src).toContain("FlagUzbekistan");
    expect(src).toContain("+998");
    expect(src).not.toContain("chevron-down");
    expect(src).toContain("SafeAreaView");
    expect(src).toContain("useAuthLandingShellMinHeight");
    expect(src).toContain("useAuthEditorialShellMinHeight");
    expect(src).toContain("AuthEditorialStage");
    expect(src).toContain("AuthHeading");
    expect(src).toContain("centerContent");
  });

  it("wires AuthLandingView with reusable provider components", () => {
    const landingSrc = fs.readFileSync(landing, "utf8");
    expect(landingSrc).toContain("export function AuthBrand");
    expect(landingSrc).toContain("export function AuthWelcomeHeader");
    expect(landingSrc).toContain("export function AuthProviderButton");
    expect(landingSrc).toContain("export function AuthProviderList");
    expect(landingSrc).toContain("export function AuthAlternativeLogin");
    expect(landingSrc).toContain("export function AuthLegalFooter");
    expect(landingSrc).toContain("export function AuthLandingView");
    expect(landingSrc).toContain("centerContent");

    const flowSrc = fs.readFileSync(flow, "utf8");
    expect(flowSrc).toContain("AuthLandingView");
    expect(flowSrc).not.toContain("countryOpen");
    expect(flowSrc).not.toContain("onCountryPress");
    expect(flowSrc).toContain("BackHandler");
    expect(flowSrc).toContain("AuthEditorialStage");
    expect(flowSrc).toContain("AuthFormShell");
    expect(flowSrc).toContain("AuthTermsCheckbox");
  });
});
