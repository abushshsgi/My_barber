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

let changed = 0;
for (const file of walk(ROOT)) {
  let src = fs.readFileSync(file, "utf8");
  if (!src.includes("morphFont")) continue;
  const orig = src;
  src = src.replace(/\.\.\.morphFont/g, "...appFontRegular");
  if (src.includes("appFontRegular") && !src.includes("app-font")) {
    if (src.includes('from "../../theme/morph-font"')) {
      src = src.replace(
        /import\s*\{([^}]+)\}\s*from\s*["']\.\.\/\.\.\/theme\/morph-font["'];?/,
        (m, inner) => {
          const parts = new Set(inner.split(",").map((s) => s.trim()).filter(Boolean));
          parts.delete("morphFont");
          parts.add("appFontRegular");
          ["appFontMedium", "appFontSemibold", "appFontBold"].forEach((n) => {
            if (src.includes(`...${n}`)) parts.add(n);
          });
          return `import { ${[...parts].join(", ")} } from "../../theme/app-font";`;
        },
      );
    } else if (src.includes('from "../../../theme/morph-font"')) {
      src = src.replace(
        /import\s*\{([^}]+)\}\s*from\s*["']\.\.\/\.\.\/\.\.\/theme\/morph-font["'];?/,
        (m, inner) => {
          const parts = new Set(inner.split(",").map((s) => s.trim()).filter(Boolean));
          parts.delete("morphFont");
          parts.add("appFontRegular");
          ["appFontMedium", "appFontSemibold", "appFontBold"].forEach((n) => {
            if (src.includes(`...${n}`)) parts.add(n);
          });
          return `import { ${[...parts].join(", ")} } from "../../../theme/app-font";`;
        },
      );
    }
  }
  if (src !== orig) {
    fs.writeFileSync(file, src);
    changed++;
    console.log(path.relative(ROOT, file));
  }
}
console.log("spread migrations:", changed);