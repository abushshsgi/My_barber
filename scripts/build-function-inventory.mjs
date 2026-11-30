#!/usr/bin/env node
/**
 * Scans user/admin/barber route files and emits docs/mysaloon-function-inventory.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function walkRoutes(dir, prefix) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const rows = [];
  for (const ent of entries) {
    if (!ent.name.endsWith(".tsx")) continue;
    const routePath = ent.name
      .replace(/\.tsx$/, "")
      .replace(/\./g, "/")
      .replace(/\/index$/, "")
      .replace(/_\./g, "/")
      .replace(/_/g, "/");
    const full = `${prefix}/${routePath}`.replace(/\/+/g, "/");
    rows.push({
      user_facing_name: ent.name.replace(/\.tsx$/, ""),
      purpose: "See route module",
      roles: prefix.includes("admin") ? ["admin"] : prefix.includes("barber") ? ["barber"] : ["user"],
      route: full,
      ui_component: path.relative(root, path.join(dir, ent.name)),
      guide_coverage: "seeded_or_pending",
      production_status: "implemented",
    });
  }
  return rows;
}

const inventory = [
  ...walkRoutes(path.join(root, "apps/user/src/routes"), ""),
  ...walkRoutes(path.join(root, "apps/admin/src/routes"), "/admin"),
  ...walkRoutes(path.join(root, "apps/barber/src/routes"), "/barber"),
  {
    user_facing_name: "Product guide API",
    purpose: "Interactive onboarding and help",
    roles: ["user", "admin"],
    route: "/api/v1/product-guides/",
    ui_component: "backend/product_guides",
    backend_endpoint: "/api/v1/product-guides/",
    guide_coverage: "user.welcome.onboarding + route guides",
    production_status: "implemented",
  },
];

const out = path.join(root, "docs/mysaloon-function-inventory.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ generated_at: new Date().toISOString(), items: inventory }, null, 2));
console.log(`Wrote ${inventory.length} rows to ${out}`);