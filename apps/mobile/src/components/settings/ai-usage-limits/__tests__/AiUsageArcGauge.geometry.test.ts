import {
  GAUGE_ARC_LENGTH,
  GAUGE_ARC_RADIUS,
  GAUGE_LAYOUT,
  GAUGE_VIEWBOX,
} from "../ai-usage-arc-gauge-geometry";

describe("AiUsageArcGauge geometry", () => {
  it("matches approved Arc Pro viewBox and arc metrics", () => {
    expect(GAUGE_VIEWBOX).toEqual({ w: 300, h: 195 });
    expect(GAUGE_ARC_RADIUS).toBe(125);
    expect(GAUGE_ARC_LENGTH).toBeCloseTo(Math.PI * 125, 5);
    expect(GAUGE_LAYOUT.centerX).toBe(150);
    expect(GAUGE_LAYOUT.pctBaselineY).toBe(118);
    expect(GAUGE_LAYOUT.statusBaselineY).toBe(143);
    expect(GAUGE_LAYOUT.labelsBaselineY).toBe(188);
    expect(GAUGE_LAYOUT.endpointLeftX).toBe(25);
    expect(GAUGE_LAYOUT.endpointRightX).toBe(275);
  });

  it("keeps label baselines below arc center (stroke inside viewBox)", () => {
    const arcBottomY = 155;
    expect(GAUGE_LAYOUT.labelsBaselineY).toBeGreaterThan(arcBottomY);
    expect(GAUGE_LAYOUT.pctBaselineY).toBeLessThan(arcBottomY);
    expect(GAUGE_LAYOUT.statusBaselineY).toBeLessThan(arcBottomY);
    expect(GAUGE_LAYOUT.statusBaselineY).toBeGreaterThan(GAUGE_LAYOUT.pctBaselineY);
  });
});