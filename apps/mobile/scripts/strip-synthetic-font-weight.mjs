import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../src");

const weightToFont = {
  "400": "appFontRegular",
  "500": "appFontMedium",
  "600": "appFontSemibold",
  "700": "appFontBold",
  "800": "appFontBold",
};

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(ent.name)) out.push(p);
  }
  return out;
}

let changed = 0;
for (const file of walk(ROOT)) {
  let src = fs.readFileSync(file, "utf8");
  if (!src.includes("fontWeight")) continue;
  const orig = src;
  src = src.replace(
    /\.\.\.appFontRegular,\s*\n\s*fontWeight:\s*["'](\d+)["'],?/g,
    (_, w) => `...${weightToFont[w] || "appFontRegular"},`,
  );
  src = src.replace(
    /\.\.\.appFontRegular,\s*fontWeight:\s*["'](\d+)["'],?/g,
    (_, w) => `...${weightToFont[w] || "appFontRegular"},`,
  );
  if (src.includes("appFontSemibold") || src.includes("appFontBold")) {
    if (!src.includes("app-font") && src.includes("theme/")) {
      // inject import if needed - skip fragile auto import
    }
  }
  if (src !== orig) {
    fs.writeFileSync(file, src);
    changed++;
    console.log(path.relative(ROOT, file));
  }
}
console.log("stripped:", changed);