import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../src");
const mapSrc = fs.readFileSync(path.join(ROOT, "lib/ionicon-map.ts"), "utf8");
const iconsSrc = fs.readFileSync(path.join(ROOT, "lib/app-icons.tsx"), "utf8");
const iconsBlock = iconsSrc.match(/export const APP_ICONS = \{([\s\S]*?)\} as const/)?.[1] ?? "";
const iconNames = new Set([...iconsBlock.matchAll(/^\s+(\w+):/gm)].map((m) => m[1]));

const mappings = [...mapSrc.matchAll(/"([^"]+)":\s*"(\w+)"/g)].map((m) => [m[1], m[2]]);
const badTarget = mappings.filter(([, target]) => !iconNames.has(target));
const dup = [];
const seen = new Map();
for (const [legacy, target] of mappings) {
  if (seen.has(legacy)) dup.push(legacy);
  seen.set(legacy, target);
}

const ionUsed = new Set();
function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (/\.tsx?$/.test(ent.name)) {
      const s = fs.readFileSync(p, "utf8");
      if (!s.includes("Ionicon") && !s.includes("Ionicons")) continue;
      const re = /(?:Ionicon|Ionicons)\s+name=(?:"([^"]+)"|{\s*"([^"]+)"\s*})/g;
      let m;
      while ((m = re.exec(s))) ionUsed.add(m[1] || m[2]);
    }
  }
}
walk(ROOT);

const unmapped = [...ionUsed].filter(
  (n) => !mapSrc.includes(`"${n}"`) && !mapSrc.includes(`'${n}'`),
);

const report = {
  mappedCount: mappings.length,
  badTarget,
  duplicateLegacy: dup,
  unmapped: unmapped.sort(),
  ionUsedCount: ionUsed.size,
  ok: badTarget.length === 0 && dup.length === 0,
};
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);