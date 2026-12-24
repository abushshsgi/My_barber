#!/usr/bin/env node
/**
 * Read-only production API contract checks (no paid AI POST bodies).
 */
const API = (process.env.EXPO_PUBLIC_API_URL || "https://api.mysaloon.uz").replace(/\/+$/, "");

const checks = [
  { name: "health", path: "/health/", expect: (s, j) => s === 200 && j?.ok === true },
  {
    name: "hairstyles catalog",
    path: "/api/v1/hairstyles/?audience=men",
    expect: (s, j) => s === 200 && (Array.isArray(j) || Array.isArray(j?.results)),
  },
  {
    name: "auth refresh schema",
    path: "/api/v1/auth/token/refresh/",
    method: "POST",
    body: {},
    expect: (s) => s === 400 || s === 401,
  },
  {
    name: "try-on GET job (missing)",
    path: "/api/v1/ai/style-tryon/not-a-real-job-id/",
    expect: (s) => s === 401 || s === 404,
  },
  {
    name: "hair-advisor scan POST auth",
    path: "/api/v1/hair-advisor/scans/",
    method: "POST",
    body: { input_method: "manual_barcode", barcode: "5901234123457" },
    expect: (s) => s === 401 || s === 403,
  },
  {
    name: "subscriptions me auth",
    path: "/api/v1/subscriptions/me/",
    expect: (s) => s === 401,
  },
];

let failed = 0;

for (const c of checks) {
  const url = `${API}${c.path}`;
  const init = {
    method: c.method || "GET",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: c.body !== undefined ? JSON.stringify(c.body) : undefined,
  };
  let status = 0;
  let json = null;
  try {
    const res = await fetch(url, init);
    status = res.status;
    const text = await res.text();
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { _raw: text.slice(0, 120) };
    }
  } catch (err) {
    console.error(`✗ ${c.name}: fetch failed`, err?.message || err);
    failed += 1;
    continue;
  }
  const ok = c.expect(status, json);
  console.log(`${ok ? "✓" : "✗"} ${c.name} → HTTP ${status}`);
  if (!ok) {
    failed += 1;
    console.log("  ", JSON.stringify(json)?.slice(0, 200));
  }
}

if (failed) process.exit(1);
console.log("\nAll contract probes passed.");