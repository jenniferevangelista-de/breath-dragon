// The live server without a key: it must still serve the page, refuse paths outside web/,
// say on /health that it has no key, and tell a browser that asks for camera play why it can't.
// (With the real key, the same server is tested end to end in CI: docs/live-browser-result.json.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { request } from "node:http";
import WebSocket from "ws";

const PORT = 7869;
async function withServer(fn) {
  const env = { ...process.env, PORT: String(PORT) }; delete env.PRESAGE_API_KEY;
  const p = spawn(process.execPath, [new URL("../server/live.mjs", import.meta.url).pathname], { env, stdio: "ignore" });
  try {
    for (let i = 0; i < 50; i++) { try { await get("/health"); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
    await fn();
  } finally { p.kill(); }
}
const get = (path) => new Promise((ok, no) => {
  const r = request({ host: "127.0.0.1", port: PORT, path }, (res) => { let b = ""; res.on("data", (d) => (b += d)); res.on("end", () => ok({ status: res.statusCode, body: b, headers: res.headers })); });
  r.on("error", no); r.end();
});

test("live server without a key: health says so, no path escapes web/, camera play explains why it is off", async () => {
  await withServer(async () => {
    const h = await get("/health");
    assert.equal(h.status, 200);
    assert.equal(JSON.parse(h.body).key, false);
    assert.equal((await get("/../package.json")).status === 200, false);
    assert.equal((await get("/%2e%2e/package.json")).status === 200, false);
    const msg = await new Promise((ok, no) => {
      const ws = new WebSocket(`ws://127.0.0.1:${PORT}/live`);
      ws.on("message", (d) => { ok(JSON.parse(String(d))); ws.close(); });
      ws.on("error", no);
    });
    assert.equal(msg.type, "error");
    assert.match(msg.message, /no Presage key/);
  });
});

test("the numbers the README quotes from the live browser test are the ones in the saved result", () => {
  const r = JSON.parse(readFileSync(new URL("../docs/live-browser-result.json", import.meta.url), "utf8"));
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  assert.equal(r.ok, true);
  assert.ok(readme.includes(`pulse (${r.bpm} bpm)`), "README pulse matches the result file");
  assert.ok(readme.includes(`breathing (${r.breathsPerMinute}/min)`), "README breathing matches the result file");
  for (const k of ["breath", "pulse", "wave", "eda", "blink", "talking", "head", "expression"]) assert.ok(r.signalUpdates[k] > 0, `${k} came back live`);
  assert.equal(r.signalUpdates.hrv, 0, "README says HRV did not arrive; the result agrees");
});
