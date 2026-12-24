import { compareSemVer, isSemVerGte } from "@mybarber/shared/semver";

describe("semver", () => {
  it("compares patch levels", () => {
    expect(compareSemVer("3.5.0", "3.4.9")).toBe(1);
    expect(isSemVerGte("3.5.0", "3.5.0")).toBe(true);
  });
});