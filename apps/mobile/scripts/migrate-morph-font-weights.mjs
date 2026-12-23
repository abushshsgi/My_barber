/**
 * Replaces synthetic bold patterns: morphFont + fontWeight → Inter face styles.
 * Run: node scripts/migrate-morph-font-weights.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../src");

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(ent.name)) out.push(p);
  }
  return out;
}

const replacements = [
  [/\.\.\.morphFont,\s*fontWeight:\s*["']700["'],?/g, "...appFontBold,"],
  [/\.\.\.morphFont,\s*fontWeight:\s*["']800["'],?/g, "...appFontBold,"],
  [/\.\.\.morphFont,\s*fontWeight:\s*["']600["'],?/g, "...appFontSemibold,"],
  [/\.\.\.morphFont,\s*fontWeight:\s*["']500["'],?/g, "...appFontMedium,"],
  [/\.\.\.morphFont,\s*fontWeight:\s*["']400["'],?/g, "...appFontRegular,"],
  [/\.\.\.morphFont,\s*\n\s*fontWeight:\s*["']700["'],?/g, "...appFontBold,"],
  [/\.\.\.morphFont,\s*\n\s*fontWeight:\s*["']800["'],?/g, "...appFontBold,"],
  [/\.\.\.morphFont,\s*\n\s*fontWeight:\s*["']600["'],?/g, "...appFontSemibold,"],
  [/\.\.\.morphFont,\s*\n\s*fontWeight:\s*["']500["'],?/g, "...appFontMedium,"],
  [/\.\.\.morphFont,\s*\n\s*fontWeight:\s*["']400["'],?/g, "...appFontRegular,"],
];

function ensureAppFontImport(src) {
  if (!src.includes("appFontBold") && !src.includes("appFontSemibold")) return src;
  if (src.includes('from "../../theme/app-font"') || src.includes("from '../../../theme/app-font'"))
    return src;
  if (src.includes("from \"../../theme/morph-font\"")) {
    return src.replace(
      /import\s*\{([^}]+)\}\s*from\s*["']\.\.\/\.\.\/theme\/morph-font["'];?/,
      (m, inner) => {
        const parts = new Set(
          inner.split(",").map((s) => s.trim()).filter(Boolean),
        );
        parts.delete("morphFont");
        const extra = ["appFontRegular", "appFontMedium", "appFontSemibold", "appFontBold"].filter(
          (n) => src.includes(`...${n}`) && !parts.has(n),
        );
        for (const e of extra) parts.add(e);
        if (parts.size === 0)
          return `import { appFontRegular, appFontMedium, appFontSemibold, appFontBold } from "../../theme/app-font";`;
        return `import { ${[...parts].join(", ")} } from "../../theme/app-font";`;
      },
    );
  }
  return src;
}

let changed = 0;
for (const file of walk(ROOT)) {
  let src = fs.readFileSync(file, "utf8");
  if (!src.includes("morphFont")) continue;
  const orig = src;
  for (const [re, rep] of replacements) src = src.replace(re, rep);
  src = ensureAppFontImport(src);
  if (src !== orig) {
    fs.writeFileSync(file, src);
    changed++;
    console.log("updated", path.relative(ROOT, file));
  }
}
console.log("files changed:", changed);