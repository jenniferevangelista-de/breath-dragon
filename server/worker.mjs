// One flight = one worker process. It owns one SmartSpectra session (the SDK's native state is
// process-global, so two players never share a process). Frames come in from the parent as JPEG,
// go to the SDK as RGBA and are dropped right after. Only the numbers go back.
import { SmartSpectraSDK, PixelFormat } from "@smartspectra/node-sdk";
import { decodeMetrics } from "@smartspectra/node-sdk/messages";
import jpeg from "jpeg-js";
import { toFrame } from "../src/signals.js";
import { LIVE_METRICS } from "./metrics.mjs";

const send = (msg) => process.send?.(msg);
const apiKey = process.env.PRESAGE_API_KEY;
if (!apiKey) { send({ type: "error", message: "server has no PRESAGE_API_KEY" }); process.exit(1); }

const sdk = new SmartSpectraSDK({ apiKey, requestedMetrics: LIVE_METRICS, enableTelemetry: false, enableAccumulatedOutput: false });
let lastUs = 0, lastT = null, accepted = 0, refused = 0, metrics = 0, decodeMs = 0, window0 = Date.now(), win = 0;
// every 10 s, one line of counts for the server log (no images, no numbers about the player)
setInterval(() => { const s = (Date.now() - window0) / 1000; console.log(`reader: ${(win / s).toFixed(1)} fps in, decode ${(decodeMs / Math.max(1, win)).toFixed(1)} ms/frame`); win = 0; decodeMs = 0; window0 = Date.now(); }, 10_000).unref();

sdk.on("metrics", (buf) => {
  const m = decodeMetrics(buf);
  if (!m || m instanceof Uint8Array) return;
  const f = toFrame(m);
  if (Object.keys(f).length) { metrics++; send({ type: "frame", f }); }
});
sdk.on("validationStatus", (code, ts, hint) => send({ type: "status", code, hint }));
let running = false;
// once the session has run, any stop (low frame rate, a stall, an SDK error) ends this reader;
// the parent starts a fresh one so the flight goes on
sdk.on("processingStatus", (st) => { if (st === 3) running = true; else if (running && (st === 1 || st === 5)) quit(); });
sdk.on("error", (code, message, retryable) => { send({ type: "error", code, message, retryable }); if (running) quit(); });

try {
  sdk.useCustomInput();
  await sdk.start();
  send({ type: "ready" });
} catch (e) {
  send({ type: "error", message: `SDK did not start: ${e.message || e}` });
  process.exit(1);
}

process.on("message", (msg) => {
  if (msg?.type === "jpeg") {
    // Frame clock: the phone's capture times, but a stall on the network (a gap over 2 s stops the SDK)
    // is shortened to one frame, so a hiccup costs a moment of reading instead of the whole flight.
    const t = Number(msg.t);
    const step = lastT === null ? 33_333 : Math.min(Math.max(1, Math.round((t - lastT) * 1000)), 250_000);
    lastT = t;
    const us = lastUs + step;
    lastUs = us;
    let img;
    const d0 = performance.now();
    try { img = jpeg.decode(Buffer.from(msg.data), { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 2 }); }
    catch { refused++; return; }
    decodeMs += performance.now() - d0; win++;
    try {
      const ok = sdk.sendFrame(img.data, img.width, img.height, img.width * 4, PixelFormat.kRGBA, us);
      ok ? accepted++ : refused++;
    } catch (e) {
      refused++;
      if (e && e.retryable === false && refused > 30 && accepted === 0) { send({ type: "error", message: e.message }); quit(); }
    }
  } else if (msg?.type === "stop") quit();
});
process.on("disconnect", quit);

let quitting = false;
async function quit() {
  if (quitting) return; quitting = true;
  send({ type: "bye", accepted, refused, metrics });
  try { await sdk.stopAsync(); } catch {}
  try { await sdk.destroy(); } catch {}
  process.exit(0);
}
