import {
  formatMorphUserError,
  isNoFaceMessage,
  MorphNoFaceError,
  MorphPlanLimitError,
} from "../api/ai";

describe("isNoFaceMessage", () => {
  it("detects Uzbek and English face hints", () => {
    expect(isNoFaceMessage("Yuzdan boshqa narsa yuklandi")).toBe(true);
    expect(isNoFaceMessage("no face in image")).toBe(true);
    expect(isNoFaceMessage("limit tugadi")).toBe(false);
  });
});

describe("formatMorphUserError", () => {
  it("normalizes API prefix and face errors", () => {
    expect(formatMorphUserError("API 400: yuz topilmadi", "fallback")).toContain("Yuzdan");
    expect(formatMorphUserError("Server xatosi", "fallback")).toBe("Server xatosi");
  });
});

describe("typed morph errors", () => {
  it("exposes stable codes", () => {
    expect(new MorphPlanLimitError("x").code).toBe("morph_plan_limit");
    expect(new MorphNoFaceError().code).toBe("no_face");
  });
});