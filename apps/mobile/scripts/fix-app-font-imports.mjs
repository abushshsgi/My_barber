import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../src");
const NEED = ["appFontRegular", "appFontMedium", "appFontSemibold", "appFontBold"];

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(ent.name)) out.push(p);
  }
  return out;
}

function depthImport(file, names) {
  const rel = path.relative(path.dirname(file), path.join(ROOT, "theme/app-font")).replace(/\\/g, "/");
  const prefix = rel.startsWith(".") ? rel : `./${rel}`;
  return `import { ${names.join(", ")} } from "${prefix}";`;
}

let changed = 0;
for (const file of walk(ROOT)) {
  if (file.includes(`${path.sep}theme${path.sep}app-font`)) continue;
  let src = fs.readFileSync(file, "utf8");
  if (src.includes("theme/app-font")) continue;
  const used = NEED.filter((n) => new RegExp(`\\.\\.\\.${n}\\b|\\b${n}\\b`).test(src));
  if (!used.length) continue;
  const line = depthImport(file, used);
  const idx = src.search(/^import /m);
  if (idx === -1) continue;
  src = src.slice(0, idx) + line + "\n" + src.slice(idx);
  fs.writeFileSync(file, src);
  changed++;
  console.log(path.relative(ROOT, file));
}
console.log("fixed imports:", changed);