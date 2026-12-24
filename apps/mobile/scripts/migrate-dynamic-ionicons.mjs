#!/usr/bin/env node
/** Replaces remaining static Ionicons with DynamicAppIcon where import exists. */
import fs from "node:fs";
import path from "node:path";

const srcRoot = path.join(path.resolve(import.meta.dirname, ".."), "src");
const SKIP = new Set([
  path.join(srcRoot, "components", "ui", "Ionicon.tsx"),
  path.join(srcRoot, "components", "ui", "DynamicAppIcon.tsx"),
]);

let n = 0;

function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (/\.tsx$/.test(ent.name) && !SKIP.has(p)) {
      let s = fs.readFileSync(p, "utf8");
      if (!s.includes("Ionicon")) continue;
      const before = s;
      s = s.replace(/import \{ Ionicon as Ionicons \}/g, "import { DynamicAppIcon as Ionicons }");
      if (s !== before) {
        const depth = path.relative(srcRoot, p).split(path.sep).length - 1;
        const imp = `${"../".repeat(depth)}components/ui/DynamicAppIcon`;
        if (!s.includes("DynamicAppIcon")) {
          s = s.replace(
            /import \{ DynamicAppIcon as Ionicons \} from ["'][^"']+["'];\n/,
            `import { DynamicAppIcon as Ionicons } from "${imp}";\n`,
          );
        }
        fs.writeFileSync(p, s);
        n++;
      }
    }
  }
}
walk(srcRoot);
console.log(`migrate-dynamic-ionicons: ${n} files now use DynamicAppIcon bridge`);