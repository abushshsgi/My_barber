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

let changed = 0;
for (const file of walk(ROOT)) {
  let src = fs.readFileSync(file, "utf8");
  const used = NEED.filter((n) => src.includes(`...${n}`));
  if (!used.length) continue;
  const m = src.match(/import\s*\{([^}]+)\}\s*from\s*["'][^"']*theme\/app-font["'];?/);
  if (!m) continue;
  const cur = m[1].split(",").map((s) => s.trim()).filter(Boolean);
  const set = new Set(cur);
  let add = false;
  for (const n of used) {
    if (!set.has(n)) {
      set.add(n);
      add = true;
    }
  }
  if (!add) continue;
  const neu = `import { ${[...set].join(", ")} } from "${src.match(/from\s*["']([^"']*theme\/app-font)["']/)[1]}";`;
  src = src.replace(/import\s*\{[^}]+\}\s*from\s*["'][^"']*theme\/app-font["'];?/, neu);
  fs.writeFileSync(file, src);
  changed++;
  console.log(path.relative(ROOT, file));
}
console.log("patched:", changed);