export type TypographyTokenSpec = {
  fontSize: number;
  lineHeight: number;
  fontWeight: 400 | 500 | 600 | 700;
};

export const TYPOGRAPHY_TOKENS = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: 700 },
  heroTitle: { fontSize: 28, lineHeight: 34, fontWeight: 700 },
  pageTitle: { fontSize: 24, lineHeight: 30, fontWeight: 700 },
  heading: { fontSize: 22, lineHeight: 28, fontWeight: 600 },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: 600 },
  subheading: { fontSize: 17, lineHeight: 22, fontWeight: 600 },
  navigationTitle: { fontSize: 17, lineHeight: 22, fontWeight: 600 },
  cardTitle: { fontSize: 16, lineHeight: 22, fontWeight: 600 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: 400 },
  bodyMedium: { fontSize: 16, lineHeight: 22, fontWeight: 500 },
  button: { fontSize: 15, lineHeight: 20, fontWeight: 600 },
  rowLabel: { fontSize: 15, lineHeight: 20, fontWeight: 500 },
  secondary: { fontSize: 14, lineHeight: 20, fontWeight: 400 },
  metadata: { fontSize: 13, lineHeight: 18, fontWeight: 400 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: 500 },
  sectionLabel: { fontSize: 12, lineHeight: 16, fontWeight: 600 },
  footerVersion: { fontSize: 12, lineHeight: 16, fontWeight: 400 },
  tabLabel: { fontSize: 10, lineHeight: 13, fontWeight: 500 },
} as const satisfies Record<string, TypographyTokenSpec>;

export type TypographyToken = keyof typeof TYPOGRAPHY_TOKENS;
