/** Dynamic Type / fontScale regression — layout vs system scaling. */
import { PixelRatio } from "react-native";
import { fontSize as responsiveFontSize } from "../utils/responsive";
import { typographyStyle } from "../theme/typography";
import { MORPH_FONT_SCALE } from "../theme/morph-appearance";

function applySystemTextScale(layoutPx: number, systemScale: number, maxMultiplier = 2) {
  return layoutPx * Math.min(systemScale, maxMultiplier);
}

describe("font scaling", () => {
  const baseScale = PixelRatio.getFontScale();

  afterEach(() => {
    jest.spyOn(PixelRatio, "getFontScale").mockRestore();
  });

  it("typographyStyle uses layout fontSize once at default scale", () => {
    jest.spyOn(PixelRatio, "getFontScale").mockReturnValue(1);
    const style = typographyStyle("body");
    expect(style.fontSize).toBe(responsiveFontSize(16));
  });

  it("layout fontSize ignores system font scale (RN scales Text separately)", () => {
    jest.spyOn(PixelRatio, "getFontScale").mockReturnValue(1);
    const at1 = responsiveFontSize(16);
    jest.spyOn(PixelRatio, "getFontScale").mockReturnValue(2);
    const at2 = responsiveFontSize(16);
    expect(at1).toBe(at2);
  });

  it("morph fs applies preference then layout fontSize once", () => {
    jest.spyOn(PixelRatio, "getFontScale").mockReturnValue(1.2);
    const morphFs = (size: number) => responsiveFontSize(size * MORPH_FONT_SCALE.m);
    expect(morphFs(16)).toBe(responsiveFontSize(16));
    const doubled = responsiveFontSize(responsiveFontSize(16));
    expect(morphFs(16)).not.toBe(doubled);
  });

  it("documents effective AppText scaling at representative system scales", () => {
    jest.spyOn(PixelRatio, "getFontScale").mockReturnValue(1);
    const layout = typographyStyle("body").fontSize as number;

    for (const system of [1, 1.2, 1.5, 2] as const) {
      const effective = applySystemTextScale(layout, system, 2);
      expect(effective).toBeGreaterThanOrEqual(layout);
      if (system <= 2) {
        expect(effective).toBe(layout * system);
      }
    }
  });

  it("records baseline font scale for CI", () => {
    expect(baseScale).toBeGreaterThan(0);
  });
});