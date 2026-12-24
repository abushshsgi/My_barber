#!/usr/bin/env node
/**
 * Permanent typography + Lucide icon regression checks for apps/mobile.
 */
import fs from "node:fs";
import path from "node:path";

const projectRoot = path.resolve(import.meta.dirname, "..");
const srcRoot = path.join(projectRoot, "src");
const sharedTokensPath = path.join(
  projectRoot,
  "..",
  "..",
  "packages",
  "shared",
  "src",
  "design-system",
  "typography.ts",
);

const errors = [];

if (!fs.existsSync(sharedTokensPath)) {
  errors.push(`shared design-system missing: ${sharedTokensPath}`);
} else {
  const shared = fs.readFileSync(sharedTokensPath, "utf8");
  const tokenMatch = shared.match(/export const TYPOGRAPHY_TOKENS = \{([\s\S]*?)\} as const/);
  if (!tokenMatch) errors.push("TYPOGRAPHY_TOKENS export not found in shared design-system");
  else {
    const keys = [...tokenMatch[1].matchAll(/^\s+(\w+):/gm)].map((m) => m[1]);
    if (keys.length < 6) errors.push(`expected typography tokens, found ${keys.length}`);
  }
}

const typographyPath = path.join(srcRoot, "theme", "typography.ts");
const typography = fs.readFileSync(typographyPath, "utf8");
if (!typography.includes("TYPOGRAPHY_TOKENS")) {
  errors.push("typography.ts must read TYPOGRAPHY_TOKENS from @mybarber/shared");
}
if (!typography.includes("interFontFamilyForWeight")) {
  errors.push("typography.ts must map weights via interFontFamilyForWeight");
}

const badWeight = [];
function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (/\.(tsx?|jsx?)$/.test(ent.name)) {
      const s = fs.readFileSync(p, "utf8");
      if (/fontWeight:\s*["']800["']/.test(s) || /fontWeight:\s*800\b/.test(s)) {
        badWeight.push(path.relative(projectRoot, p));
      }
    }
  }
}
walk(srcRoot);

if (badWeight.length) {
  errors.push(`synthetic fontWeight 800 still present: ${badWeight.slice(0, 5).join(", ")}`);
}

const appIconsPath = path.join(srcRoot, "lib", "app-icons.tsx");
let appIconCount = 0;
if (fs.existsSync(appIconsPath)) {
  const appIcons = fs.readFileSync(appIconsPath, "utf8");
  if (!appIcons.includes("lucide-react-native")) {
    errors.push("app-icons.tsx must re-export Lucide icons from lucide-react-native");
  }
  appIconCount = [...appIcons.matchAll(/^\s+\w+:/gm)].length;
}
if (appIconCount < 20) {
  errors.push(`expected APP_ICONS map with Lucide entries, found ${appIconCount}`);
}

const iconMetricsPath = path.join(
  projectRoot,
  "..",
  "..",
  "packages",
  "shared",
  "src",
  "design-system",
  "icon-metrics.ts",
);
if (fs.existsSync(iconMetricsPath)) {
  const iconMetrics = fs.readFileSync(iconMetricsPath, "utf8");
  for (const key of ["navigation", "settings", "header", "chevron"]) {
    if (!iconMetrics.includes(`${key}:`)) {
      errors.push(`ICON_SIZES missing semantic key: ${key}`);
    }
  }
  if (!iconMetrics.includes("ui: 1.8")) {
    errors.push("ICON_STROKES.ui must be 1.8");
  }
  if (!/settings:\s*20/.test(iconMetrics)) {
    errors.push("ICON_SIZES.settings must be 20");
  }
  if (!/chevron:\s*16/.test(iconMetrics)) {
    errors.push("ICON_SIZES.chevron must be 16");
  }
}

let appIconUsages = 0;
function countAppIconUsage(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) countAppIconUsage(p);
    else if (/\.tsx?$/.test(ent.name)) {
      const s = fs.readFileSync(p, "utf8");
      if (s.includes("APP_ICONS") || s.includes("AppIcon")) appIconUsages += 1;
    }
  }
}
countAppIconUsage(srcRoot);
if (appIconUsages < 10) {
  errors.push(`expected AppIcon usage across screens, found ${appIconUsages} files`);
}

const ionMap = path.join(srcRoot, "lib", "ionicon-map.ts");
if (!fs.existsSync(ionMap)) {
  errors.push("ionicon-map.ts missing (legacy icon bridge)");
}

const allowPath = path.join(srcRoot, "lib", "icon-allowlist.json");
const allow = fs.existsSync(allowPath)
  ? JSON.parse(fs.readFileSync(allowPath, "utf8"))
  : { allowedLiteralPx: [10, 11, 12, 72], exemptFiles: [] };

const expoImports = [];
const rawIoniconImports = [];
const badAppIconSizes = [];
const badChevronSizes = [];

function auditIcons(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      auditIcons(p);
      continue;
    }
    if (!/\.tsx$/.test(ent.name)) continue;
    const rel = path.relative(srcRoot, p).replace(/\\/g, "/");
    if (allow.exemptFiles?.includes(rel)) continue;
    const s = fs.readFileSync(p, "utf8");
    if (/@expo\/vector-icons/.test(s)) {
      expoImports.push(rel);
    }
    if (/import \{ Ionicon as Ionicons \}/.test(s)) {
      rawIoniconImports.push(rel);
    }
    for (const m of s.matchAll(/<AppIcon[^>]*\ssize=\{(\d+)\}/g)) {
      const px = Number(m[1]);
      if (!allow.allowedLiteralPx?.includes(px)) {
        badAppIconSizes.push(`${rel}:${px}`);
      }
    }
    if (s.includes('name="close"') && /<AppIcon[^>]*name=["']close["'][^>]*size=["']chevron["']/.test(s)) {
      badChevronSizes.push(`${rel}:close-as-chevron-size`);
    }
    if (s.includes('name="chevron"') || s.includes("name={'chevron'}")) {
      const chevronBad = /<AppIcon\b[^>]*\bname=["']chevron["'][^>]*\bsize=["'](?!chevron)[^"']+["']/
        .test(s);
      const chevronBadRev = /<AppIcon\b[^>]*\bsize=["'](?!chevron)[^"']+["'][^>]*\bname=["']chevron["']/
        .test(s);
      if (chevronBad || chevronBadRev) {
        badChevronSizes.push(rel);
      }
    }
  }
}
auditIcons(srcRoot);

if (expoImports.length) {
  errors.push(
    `@expo/vector-icons outside bridge: ${expoImports.slice(0, 8).join(", ")}`,
  );
}
if (rawIoniconImports.length) {
  errors.push(
    `use DynamicAppIcon instead of Ionicon: ${rawIoniconImports.slice(0, 8).join(", ")}`,
  );
}
if (badAppIconSizes.length) {
  errors.push(
    `non-semantic AppIcon pixel sizes: ${badAppIconSizes.slice(0, 8).join(", ")}`,
  );
}
if (badChevronSizes.length) {
  errors.push(
    `chevron AppIcon must use size="chevron": ${badChevronSizes.slice(0, 8).join(", ")}`,
  );
}

const navChevronPath = path.join(srcRoot, "components", "ui", "NavChevron.tsx");
if (!fs.existsSync(navChevronPath)) {
  errors.push("NavChevron.tsx missing (standard list disclosure chevron)");
}

const backAllowPath = path.join(srcRoot, "lib", "back-button-allowlist.json");
const backAllow = fs.existsSync(backAllowPath)
  ? JSON.parse(fs.readFileSync(backAllowPath, "utf8"))
  : { exemptFiles: [] };
const customBackHits = [];
function auditBackButtons(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      auditBackButtons(p);
      continue;
    }
    if (!/\.tsx$/.test(ent.name)) continue;
    const rel = path.relative(srcRoot, p).replace(/\\/g, "/");
    if (backAllow.exemptFiles?.includes(rel)) continue;
    const s = fs.readFileSync(p, "utf8");
    if (/<AppIcon\b[^>]*\bname=["']back["']/.test(s)) {
      customBackHits.push(rel);
    }
    if (/arrow-back|chevron-back|ArrowLeft/.test(s)) {
      customBackHits.push(`${rel}:legacy-arrow`);
    }
  }
}
auditBackButtons(srcRoot);
if (customBackHits.length) {
  errors.push(
    `custom back glyphs — use NativeBackButton (allowlist exempt): ${[...new Set(customBackHits)].slice(0, 12).join(", ")}`,
  );
}

const nativeBackPath = path.join(srcRoot, "components", "ui", "NativeBackButton.tsx");
if (fs.existsSync(nativeBackPath)) {
  const nativeBack = fs.readFileSync(nativeBackPath, "utf8");
  if (!nativeBack.includes("PressableFeedback")) {
    errors.push("NativeBackButton must use PressableFeedback");
  }
  if (!nativeBack.includes('size="header"')) {
    errors.push('NativeBackButton must use AppIcon size="header" (22dp)');
  }
}

if (errors.length) {
  console.error("validate-typography-icons:\n" + errors.map((e) => ` - ${e}`).join("\n"));
  process.exit(1);
}

console.log(
  `validate-typography-icons: OK (${appIconCount} APP_ICONS, ${appIconUsages} AppIcon usages)`,
);