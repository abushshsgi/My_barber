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

const pairs = [
  [/(\.\.\.appFontRegular,)([^}]*?)fontWeight:\s*["']800["'],?\s*/g, "...appFontBold,$2"],
  [/(\.\.\.appFontRegular,)([^}]*?)fontWeight:\s*["']700["'],?\s*/g, "...appFontBold,$2"],
  [/(\.\.\.appFontRegular,)([^}]*?)fontWeight:\s*["']600["'],?\s*/g, "...appFontSemibold,$2"],
  [/(\.\.\.appFontRegular,)([^}]*?)fontWeight:\s*["']500["'],?\s*/g, "...appFontMedium,$2"],
  [/fontWeight:\s*["']800["'],\s*/g, ""],
];

let changed = 0;
for (const file of walk(ROOT)) {
  let src = fs.readFileSync(file, "utf8");
  const orig = src;
  for (const [re, rep] of pairs) src = src.replace(re, rep);
  if (src !== orig) {
    fs.writeFileSync(file, src);
    changed++;
  }
}
console.log("files:", changed);