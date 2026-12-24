#!/usr/bin/env node
/**
 * Regression guard: Metro Lucide CJS resolver (web only) must stay intact;
 * native platforms must not be rewritten to CJS.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const projectRoot = path.resolve(import.meta.dirname, "..");
const require = createRequire(path.join(projectRoot, "package.json"));

const metroPath = path.join(projectRoot, "metro.config.js");
const source = fs.readFileSync(metroPath, "utf8");
if (!source.includes('platform === "web"') || !source.includes("resolveLucideWebCjs")) {
  console.error("validate-metro-lucide: missing web Lucide resolver in metro.config.js");
  process.exit(1);
}

const config = require(metroPath);
const resolveRequest = config?.resolver?.resolveRequest;
if (typeof resolveRequest !== "function") {
  console.error("validate-metro-lucide: resolver.resolveRequest not configured");
  process.exit(1);
}

const lucideRoot = path.join(projectRoot, "node_modules/lucide-react-native");
const mainCjs = path.join(lucideRoot, "dist/cjs/lucide-react-native.js");
const sampleIconCjs = path.join(lucideRoot, "dist/cjs/icons/scan.js");
for (const file of [mainCjs, sampleIconCjs]) {
  if (!fs.existsSync(file)) {
    console.error(`validate-metro-lucide: expected CJS bundle missing: ${file}`);
    process.exit(1);
  }
}

const ctx = { originModulePath: path.join(projectRoot, "App.tsx"), resolveRequest: () => null };

function assertWeb(moduleName, expectPath) {
  const result = resolveRequest(ctx, moduleName, "web");
  if (!result || result.type !== "sourceFile" || result.filePath !== expectPath) {
    console.error(
      `validate-metro-lucide: web resolve failed for ${moduleName}`,
      result?.filePath ?? result,
    );
    process.exit(1);
  }
}

function assertNativeUnchanged(moduleName) {
  const native = resolveRequest(ctx, moduleName, "ios");
  const web = resolveRequest(ctx, moduleName, "web");
  if (!web || web.type !== "sourceFile") {
    console.error(`validate-metro-lucide: expected web override for ${moduleName}`);
    process.exit(1);
  }
  if (
    native &&
    native.type === "sourceFile" &&
    native.filePath === web.filePath &&
    native.filePath.includes(`${path.sep}dist${path.sep}cjs${path.sep}`)
  ) {
    console.error(`validate-metro-lucide: native incorrectly routed to Lucide CJS for ${moduleName}`);
    process.exit(1);
  }
}

assertWeb("lucide-react-native", mainCjs);
assertWeb("lucide-react-native/icons/scan", sampleIconCjs);
assertNativeUnchanged("lucide-react-native");

console.log("validate-metro-lucide: OK (web CJS, native not forced to CJS)");