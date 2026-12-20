// Breath Dragon live server: the web game + Presage SmartSpectra on your own camera, from any browser.
//
// Presage has no browser SDK, so the browser sends small JPEG frames of the camera over a WebSocket,
// this server hands them to the official Node SDK and sends the numbers back. The API key lives here,
// in the PRESAGE_API_KEY environment variable: players never see or paste a key.
// Frames are never written to disk or logged; each flight runs in its own process and ends with it.
//
//   PRESAGE_API_KEY=... node server/live.mjs        (then open http://localhost:7860)
import { createServer } from "node:http";
import { fork } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "web");
const PORT = Number(process.env.PORT || 7860);
const MAX_FLIGHTS = Number(process.env.MAX_FLIGHTS || 3);
const MAX_SECONDS = Number(process.env.MAX_FLIGHT_SECONDS || 600);
const MAX_FRAME_BYTES = 400_000;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".woff2": "font/woff2", ".mp4": "video/mp4", ".webm": "video/webm", ".png": "image/png", ".svg": "image/svg+xml", ".apk": "application/vnd.android.package-archive" };

let flights = 0;
const log = (...a) => console.log(new Date().toISOString(), ...a);

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true, key: !!process.env.PRESAGE_API_KEY, flights, max: MAX_FLIGHTS }));
  }
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith("/")) p += "index.html";
  const file = normalize(join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try {
    const s = await stat(file);
    if (!s.isFile()) throw 0;
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-cache",
      // the camera may be used by this page only; no third-party anything
      "permissions-policy": "camera=(self), microphone=()", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end("not found"); }
});

const wss = new WebSocketServer({ server, path: "/live", maxPayload: MAX_FRAME_BYTES });

wss.on("connection", (ws, req) => {
  const out = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
  if (!process.env.PRESAGE_API_KEY) { out({ type: "error", message: "This server has no Presage key." }); return ws.close(); }
  if (flights >= MAX_FLIGHTS) { out({ type: "busy", max: MAX_FLIGHTS }); return ws.close(); }
  flights++;
  const started = Date.now();
  let frames = 0, ended = false, restarts = 0, worker = null, ready = false;
  log("flight start", { flights });
  // If the SDK stops mid-flight (for example the phone's frame rate dropped for a while), a fresh reader
  // takes over and the flight goes on; the player only sees a short "reading again" hint.
  const spawn = () => {
    ready = false;
    const w = fork(join(HERE, "worker.mjs"), [], { serialization: "advanced", stdio: ["ignore", "inherit", "inherit", "ipc"] });
    worker = w;
    w.on("message", (m) => {
      if (m?.type === "bye") { log("reader end", { seconds: Math.round((Date.now() - started) / 1000), frames, restarts, ...m }); return; }
      if (m?.type === "ready") { ready = true; if (restarts) return; }
      if (m?.type === "error" && m.retryable === false && !ended) { log("reader error", m.code, m.message); w.send({ type: "stop" }); return; }
      out(m);
    });
    w.on("exit", (code) => {
      if (ended || w !== worker) return;
      if (restarts < 5 && Date.now() - started > 3000) { restarts++; out({ type: "status", code: "RESTART", hint: "Reading again…" }); spawn(); }
      else { out({ type: "error", message: `The reader stopped (${code}).` }); ws.close(); }
    });
  };
  spawn();
  const end = () => {
    if (ended) return; ended = true; flights--;
    clearTimeout(cap);
    log("flight end", { seconds: Math.round((Date.now() - started) / 1000), frames, restarts });
    const w = worker;
    if (w?.connected) w.send({ type: "stop" });
    setTimeout(() => w?.kill("SIGKILL"), 8000).unref();
  };
  const cap = setTimeout(() => { out({ type: "timeout", seconds: MAX_SECONDS }); ws.close(); }, MAX_SECONDS * 1000);
  ws.on("message", (data, isBinary) => {
    // one binary message = 8-byte float64 capture time in ms + one JPEG frame
    if (!isBinary || data.length < 12 || !ready || !worker?.connected) return;
    frames++;
    const t = data.readDoubleLE(0);
    worker.send({ type: "jpeg", t, data: data.subarray(8) });
  });
  ws.on("close", end);
  ws.on("error", end);
});

server.listen(PORT, () => log(`Breath Dragon live on :${PORT} (key ${process.env.PRESAGE_API_KEY ? "set" : "MISSING"}, max ${MAX_FLIGHTS} flights)`));
