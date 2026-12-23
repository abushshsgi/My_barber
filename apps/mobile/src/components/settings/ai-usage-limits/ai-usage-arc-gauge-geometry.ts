/** Tasdiqlangan Arc Pro gauge — normalizatsiya qilingan SVG koordinatalari */
export const GAUGE_VIEWBOX = { w: 300, h: 195 } as const;
export const GAUGE_ARC_D = "M25 155 A125 125 0 0 1 275 155";
export const GAUGE_ARC_RADIUS = 125;
export const GAUGE_ARC_LENGTH = Math.PI * GAUGE_ARC_RADIUS;
export const GAUGE_STROKE = 14;
export const GAUGE_LAYOUT = {
  pctBaselineY: 118,
  statusBaselineY: 143,
  labelsBaselineY: 188,
  endpointLeftX: 25,
  endpointRightX: 275,
  centerX: 150,
} as const;