#!/usr/bin/env node
/**
 * Capture public performance baselines (no auth). Writes JSON under docs/performance/.
 * Usage: node scripts/v350-performance-baseline.mjs [--url=https://mysaloon.uz]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "docs", "performance");
const base = (process.argv.find((a) => a.startsWith("--url="))?.split("=")[1] ?? "https://mysaloon.uz").replace(/\/$/, "");

const targets = [
  { name: "home", path: "/" },
  { name: "blog", path: "/blog" },
  { name: "explore", path: "/explore" },
];

async function probe(target) {
  const url = `${base}${target.path}`;
  const started = performance.now();
  const res = await fetch(url, { redirect: "follow", headers: { "User-Agent": "MySaloonV350Baseline/1.0" } });
  const elapsed = Math.round(performance.now() - started);
  const text = await res.text();
  return {
    url,
    status: res.status,
    ttfb_ms: elapsed,
    transfer_bytes: Buffer.byteLength(text, "utf8"),
    cache_control: res.headers.get("cache-control"),
    content_encoding: res.headers.get("content-encoding"),
  };
}

const collectedAt = new Date().toISOString();
const rows = [];
for (const target of targets) {
  try {
    rows.push({ ...target, ...(await probe(target)) });
  } catch (err) {
    rows.push({ ...target, error: String(err) });
  }
}

fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, `v350-baseline-${collectedAt.slice(0, 10)}.json`);
const payload = {
  collected_at: collectedAt,
  base,
  note: "Lightweight HTTP probe — run Lighthouse separately for LCP/INP/CLS.",
  rows,
};
fs.writeFileSync(outPath, JSON.stringify(payload, null, 2));
console.log(`Wrote ${outPath}`);