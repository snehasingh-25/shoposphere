#!/usr/bin/env node
/**
 * Quick public API smoke checks (no auth). Run: node scripts/smoke-public-api.mjs [baseUrl]
 */
const base = (process.argv[2] || process.env.API_BASE || "http://localhost:3004").replace(/\/$/, "");

const routes = [
  ["GET", "/categories?includeAnime=true"],
  ["GET", "/categories/by-slug/magic-jewellery"],
  ["GET", "/anime-categories/by-slug/glow-in-dark"],
  ["GET", "/anime-frames"],
  ["GET", "/products?limit=3"],
  ["GET", "/home"],
];

let failed = 0;
for (const [method, path] of routes) {
  const url = `${base}${path}`;
  try {
    const res = await fetch(url);
    const ok = res.ok;
    if (!ok) {
      console.error(`FAIL ${method} ${path} → ${res.status}`);
      failed += 1;
    } else {
      console.log(`OK   ${method} ${path} → ${res.status}`);
    }
  } catch (err) {
    console.error(`FAIL ${method} ${path} → ${err.message}`);
    failed += 1;
  }
}

if (failed > 0) {
  process.exit(1);
}
console.log("All smoke checks passed.");