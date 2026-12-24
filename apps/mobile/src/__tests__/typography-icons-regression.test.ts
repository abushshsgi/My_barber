import { execFileSync } from "node:child_process";
import path from "node:path";

const mobileRoot = path.resolve(__dirname, "../..");

describe("typography and icon regressions", () => {
  it("typographyStyle defaults include system font scaling", () => {
    const { typographyStyle } = require("../theme/typography");
    const fs = jest.requireActual("../utils/responsive").fontSize as (n: number) => number;
    const style = typographyStyle("body");
    expect(style.fontSize).toBe(fs(16));
  });
  it("passes validate-typography-icons.mjs", () => {
    execFileSync("node", ["scripts/validate-typography-icons.mjs"], {
      cwd: mobileRoot,
      stdio: "pipe",
      encoding: "utf8",
    });
  });

  it("passes validate-metro-lucide.mjs", () => {
    execFileSync("node", ["scripts/validate-metro-lucide.mjs"], {
      cwd: mobileRoot,
      stdio: "pipe",
      encoding: "utf8",
    });
  });
});