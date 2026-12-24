import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../src");
const ICON_PATH = path.resolve(ROOT, "components/ui/Ionicon.tsx");

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(ent.name)) out.push(p);
  }
  return out;
}

function relImport(fromFile) {
  let rel = path.relative(path.dirname(fromFile), ICON_PATH).replace(/\\/g, "/");
  if (!rel.startsWith(".")) rel = `./${rel}`;
  return rel.replace(/\.tsx$/, "");
}

let changed = 0;
for (const file of walk(ROOT)) {
  if (file === ICON_PATH) continue;
  let src = fs.readFileSync(file, "utf8");
  if (!src.includes('@expo/vector-icons')) continue;
  const orig = src;
  if (src.includes('import { Ionicons } from "@expo/vector-icons"')) {
    src = src.replace(
      'import { Ionicons } from "@expo/vector-icons";',
      `import { Ionicon as Ionicons } from "${relImport(file)}";`,
    );
  }
  if (src.includes('import { Feather } from "@expo/vector-icons"')) {
    src = src.replace(
      'import { Feather } from "@expo/vector-icons";',
      `import { Ionicon as Feather } from "${relImport(file)}";`,
    );
  }
  if (src !== orig) {
    fs.writeFileSync(file, src);
    changed++;
    console.log(path.relative(ROOT, file));
  }
}
console.log("import migrations:", changed);