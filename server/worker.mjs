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
let lastUs = 0, accepted = 0, refused = 0, metrics = 0;

sdk.on("metrics", (buf) => {
  const m = decodeMetrics(buf);
  if (!m || m instanceof Uint8Array) return;
  const f = toFrame(m);
  if (Object.keys(f).length) { metrics++; send({ type: "frame", f }); }
});
sdk.on("validationStatus", (code, ts, hint) => send({ type: "status", code, hint }));
sdk.on("error", (code, message, retryable) => send({ type: "error", code, message, retryable }));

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
    let us = Math.round(Number(msg.t) * 1000);
    if (!(us > lastUs)) us = lastUs + 1;   // the SDK wants strictly increasing timestamps
    lastUs = us;
    let img;
    try { img = jpeg.decode(Buffer.from(msg.data), { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 2 }); }
    catch { refused++; return; }
    const ok = sdk.sendFrame(img.data, img.width, img.height, img.width * 4, PixelFormat.kRGBA, us);
    ok ? accepted++ : refused++;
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
