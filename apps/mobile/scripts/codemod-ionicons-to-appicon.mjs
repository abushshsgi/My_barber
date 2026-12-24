#!/usr/bin/env node
/**
 * Migrates <Ionicons name="glyph" .../> to <AppIcon .../> when mapped in ionicon-map.
 */
import fs from "node:fs";
import path from "node:path";

const projectRoot = path.resolve(import.meta.dirname, "..");
const srcRoot = path.join(projectRoot, "src");

const mapSrc = fs.readFileSync(path.join(srcRoot, "lib", "ionicon-map.ts"), "utf8");
const IONICON_TO_APP = {};
for (const m of mapSrc.matchAll(/"([^"]+)":\s*"(\w+)"/g)) {
  IONICON_TO_APP[m[1]] = m[2];
}

const allowSrc = fs.readFileSync(path.join(srcRoot, "lib", "ionicon-allowlist.ts"), "utf8");
const ALLOW = new Set();
for (const m of allowSrc.matchAll(/"logo-[^"]+"/g)) {
  ALLOW.add(m[0].slice(1, -1));
}

function pxToToken(px) {
  if (px <= 14) return "inline";
  if (px <= 16) return "chevron";
  if (px <= 20) return "button";
  if (px <= 22) return "settings";
  if (px <= 24) return "header";
  if (px <= 28) return "feature";
  if (px <= 44) return "emptyState";
  return String(px);
}

function strokeAttr(glyph) {
  if (glyph.includes("chevron") || glyph === "chevron-forward" || glyph === "chevron-back") {
    return ' strokeVariant="chevron"';
  }
  return ' strokeVariant="ui"';
}

function resolveSizeToken(sizeExpr) {
  const trimmed = sizeExpr.trim();
  const num = /^\d+$/.test(trimmed) ? Number(trimmed) : null;
  if (num != null) {
    const tok = pxToToken(num);
    return /^\d+$/.test(tok) ? `{${tok}}` : `"${tok}"`;
  }
  const iconKey = trimmed.match(/ICON_SIZES\.(\w+)/)?.[1];
  if (iconKey) return `"${iconKey}"`;
  return `{${trimmed}}`;
}

const SKIP = new Set([path.join(srcRoot, "components", "ui", "Ionicon.tsx")]);

let filesTouched = 0;
let replacements = 0;

const TAG_RE =
  /<Ionicons\s+name="([^"]+)"\s+size=\{([^}]+)\}\s+color=(?:\{([^}]+)\}|"([^"]+)")(?:(?:\s+active=\{[^}]+\})|\s+style=\{[^}]+\})*\s*\/>/g;

const TAG_RE2 =
  /<Ionicons\s+name="([^"]+)"\s+size=\{([^}]+)\}\s+color=(?:\{([^}]+)\}|"([^"]+)")\s+style=\{([^}]+)\}\s*\/>/g;

function appIconImportPath(filePath) {
  const depth = path.relative(srcRoot, filePath).split(path.sep).length - 1;
  return depth === 0 ? "./components/ui/AppIcon" : `${"../".repeat(depth)}components/ui/AppIcon`;
}

function ensureAppIconImport(s, filePath) {
  const imp = appIconImportPath(filePath);
  if (s.includes(`"${imp}"`) || s.includes(`'${imp}'`)) return s;
  const line = `import { AppIcon } from "${imp}";\n`;
  const m = s.match(/^import .+;\n/m);
  if (m) {
    const idx = s.indexOf(m[0]) + m[0].length;
    return s.slice(0, idx) + line + s.slice(idx);
  }
  return line + s;
}

function replaceTags(s, glyph, sizeExpr, colorBrace, colorQuote, styleExpr) {
  if (ALLOW.has(glyph)) return null;
  const appName = IONICON_TO_APP[glyph];
  if (!appName) return null;
  const color = colorBrace ? `{${colorBrace}}` : `"${colorQuote}"`;
  const size = resolveSizeToken(sizeExpr);
  const style = styleExpr ? ` style={${styleExpr}}` : "";
  replacements += 1;
  return `<AppIcon name="${appName}" size=${size} color=${color}${strokeAttr(glyph)}${style} />`;
}

function migrateFile(filePath) {
  let s = fs.readFileSync(filePath, "utf8");
  if (!s.includes("Ionicons")) return;

  let changed = false;
  s = s.replace(TAG_RE2, (full, glyph, sizeExpr, cB, cQ, styleExpr) => {
    const next = replaceTags(s, glyph, sizeExpr, cB, cQ, styleExpr);
    if (next) changed = true;
    return next ?? full;
  });

  s = s.replace(TAG_RE, (full, glyph, sizeExpr, cB, cQ) => {
    const next = replaceTags(s, glyph, sizeExpr, cB, cQ, null);
    if (next) changed = true;
    return next ?? full;
  });

  if (!changed) return;

  s = ensureAppIconImport(s, filePath);

  if (!/<Ionicons[\s/>]/.test(s)) {
    s = s.replace(/import \{ Ionicon as Ionicons \} from ["'][^"']+["'];\n/g, "");
  }

  fs.writeFileSync(filePath, s);
  filesTouched += 1;
}

function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === "__tests__") continue;
      walk(p);
    } else if (/\.tsx$/.test(ent.name) && !SKIP.has(p)) {
      migrateFile(p);
    }
  }
}

walk(srcRoot);
console.log(`codemod-ionicons: ${replacements} replacements in ${filesTouched} files`);