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

const re = /^(\s+[\w$]+:\s*\{)([^}\n]*?)fontWeight:\s*["']800["'],?\s*([^}\n]*)\},?\s*$/gm;

let changed = 0;
for (const file of walk(ROOT)) {
  let src = fs.readFileSync(file, "utf8");
  if (!src.includes('fontWeight: "800"') && !src.includes("fontWeight: '800'")) continue;
  const orig = src;
  src = src.replace(re, (_m, start, before, after) => {
    const parts = `${before}${after}`.replace(/^\s*,\s*|,\s*$/g, "").trim();
    return parts ? `${start}...appFontBold, ${parts} },` : `${start}...appFontBold },`;
  });
  if (src !== orig) {
    fs.writeFileSync(file, src);
    changed++;
    console.log(path.relative(ROOT, file));
  }
}
console.log("changed:", changed);