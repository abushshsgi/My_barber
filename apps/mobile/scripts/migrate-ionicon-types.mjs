import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../src");
const TYPES = path.join(ROOT, "lib/ionicon-types.ts");

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(ent.name)) out.push(p);
  }
  return out;
}

function typeImport(file) {
  let rel = path.relative(path.dirname(file), TYPES).replace(/\\/g, "/");
  if (!rel.startsWith(".")) rel = `./${rel}`;
  return rel.replace(/\.ts$/, "");
}

let changed = 0;
for (const file of walk(ROOT)) {
  if (file === TYPES) continue;
  let src = fs.readFileSync(file, "utf8");
  if (!src.includes("typeof Ionicons.glyphMap")) continue;
  const orig = src;
  src = src.replace(/keyof typeof Ionicons\.glyphMap/g, "IoniconName");
  if (!src.includes("IoniconName")) continue;
  if (!src.includes("ionicon-types")) {
    const imp = `import type { IoniconName } from "${typeImport(file)}";\n`;
    const idx = src.search(/^import /m);
    src = src.slice(0, idx) + imp + src.slice(idx);
  }
  if (src !== orig) {
    fs.writeFileSync(file, src);
    changed++;
    console.log(path.relative(ROOT, file));
  }
}
console.log("type migrations:", changed);