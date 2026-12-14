import fs from "node:fs";
import path from "node:path";

const authDir = path.join(__dirname, "..", "auth");

describe("Google auth platform split", () => {
  it("keeps native Sign-In free of AuthSession redirect OAuth", () => {
    const native = fs.readFileSync(path.join(authDir, "GoogleAuthSession.tsx"), "utf8");
    expect(native).toContain("@react-native-google-signin/google-signin");
    expect(native).toContain("webClientId");
    expect(native).not.toContain("expo-auth-session");
    expect(native).not.toContain("useIdTokenAuthRequest");
    expect(native).not.toContain("makeRedirectUri");
    expect(native).not.toContain("window.location.assign");
  });

  it("uses explicit origin redirect only on the web AuthSession path", () => {
    const web = fs.readFileSync(path.join(authDir, "GoogleAuthSession.web.tsx"), "utf8");
    expect(web).toContain("expo-auth-session");
    expect(web).toContain("useIdTokenAuthRequest");
    expect(web).toContain("window.location.origin");
    expect(web).toContain("redirect_uri");
    expect(web).not.toContain("api.mysaloon.uz");
  });
});
