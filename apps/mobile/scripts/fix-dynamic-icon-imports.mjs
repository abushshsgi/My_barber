#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const srcRoot = path.join(path.resolve(import.meta.dirname, ".."), "src");
let n = 0;

function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (ent.name.endsWith(".tsx")) {
      let s = fs.readFileSync(p, "utf8");
      const next = s.replace(
        /import \{ DynamicAppIcon as Ionicons \} from ["']([^"']*)\/Ionicon["'];/g,
        (_, prefix) => {
          n += 1;
          return `import { DynamicAppIcon as Ionicons } from "${prefix}/DynamicAppIcon";`;
        },
      );
      if (next !== s) fs.writeFileSync(p, next);
    }
  }
}

walk(srcRoot);
console.log(`fix-dynamic-icon-imports: ${n} imports corrected`);