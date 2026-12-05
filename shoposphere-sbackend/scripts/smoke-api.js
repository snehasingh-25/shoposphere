#!/usr/bin/env node
/**
 * Lightweight API smoke tests (no auth secrets). Run with backend up:
 *   node scripts/smoke-api.js
 *   API_BASE=http://127.0.0.1:3004 node scripts/smoke-api.js
 */
const base = (process.env.API_BASE || "http://127.0.0.1:3004").replace(/\/$/, "");

async function check(name, fn) {
  try {
    await fn();
    console.log(`PASS  ${name}`);
    return true;
  } catch (e) {
    console.error(`FAIL  ${name}: ${e.message}`);
    return false;
  }
}

async function get(path) {
  const res = await fetch(`${base}${path}`);
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  if (!res.ok) throw new Error(`${res.status} ${typeof body === "object" ? body.error || body.message : text}`);
  return body;
}

async function post(path, init = {}) {
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(init.headers || {}) },
    body: init.body,
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

async function main() {
  let passed = 0;
  let failed = 0;
  const run = async (name, fn) => {
    if (await check(name, fn)) passed += 1;
    else failed += 1;
  };

  await run("GET /", async () => {
    const res = await fetch(`${base}/`);
    if (!res.ok) throw new Error(String(res.status));
  });

  await run("GET /home", async () => {
    const data = await get("/home");
    if (!Array.isArray(data.categories)) throw new Error("missing categories");
  });

  await run("GET /anime-frames/customize-product", async () => {
    const data = await get("/anime-frames/customize-product");
    if (!data?.id || !data.isCustomizable) throw new Error("customize product not ready");
  });

  await run("GET /payments/config", async () => {
    const data = await get("/payments/config");
    if (!("razorpayKeyId" in data)) throw new Error("missing razorpayKeyId");
  });

  await run("POST /payments/create-order rejects empty cart", async () => {
    const { res, data } = await post("/payments/create-order", {
      body: JSON.stringify({ sessionId: "smoke-empty-session" }),
    });
    if (res.status !== 400) throw new Error(`expected 400 got ${res.status}`);
    if (!String(data.error || "").toLowerCase().includes("cart")) throw new Error(data.error || "bad error");
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});