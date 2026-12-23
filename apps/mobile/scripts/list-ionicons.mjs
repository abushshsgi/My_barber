import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../src");
const names = new Set();

function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (/\.tsx?$/.test(ent.name)) {
      const s = fs.readFileSync(p, "utf8");
      if (!s.includes("Ionicons")) continue;
      const re = /Ionicons\s+name=\{?"([^"']+)"/g;
      let m;
      while ((m = re.exec(s))) names.add(m[1]);
    }
  }
}
walk(ROOT);
console.log([...names].sort().join("\n"));