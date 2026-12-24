#!/usr/bin/env node
/** Prints route → component map for UI_REFINEMENT_V350.md maintenance. */
import fs from "node:fs";
import path from "node:path";

const mobileRoot = path.resolve(import.meta.dirname, "..");
const navDir = path.join(mobileRoot, "src", "navigation");

const rows = [];
for (const file of fs.readdirSync(navDir)) {
  if (!file.endsWith(".tsx")) continue;
  const text = fs.readFileSync(path.join(navDir, file), "utf8");
  const nav = file.replace(".tsx", "");
  for (const m of text.matchAll(/Stack\.Screen\s+name="([^"]+)"\s+component=\{(\w+)\}/g)) {
    rows.push({ route: m[1], component: m[2], navigator: nav });
  }
  for (const m of text.matchAll(/Tab\.Screen\s+name="([^"]+)"\s+component=\{(\w+)\}/g)) {
    rows.push({ route: `Tab:${m[1]}`, component: m[2], navigator: nav });
  }
}

rows.sort((a, b) => a.route.localeCompare(b.route));
console.log(`# Routes (${rows.length})\n`);
for (const r of rows) {
  console.log(`- ${r.route} → ${r.component} (${r.navigator})`);
}