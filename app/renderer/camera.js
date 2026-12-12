// The real thing: Presage SmartSpectra on the live camera, every metric the game uses.
// Frames go to the SDK in this app's main process and are never stored. Telemetry is off.
import { SmartSpectraSDK, MetricType } from "@smartspectra/node-sdk/renderer";
import { decodeMetrics } from "@smartspectra/node-sdk/messages";
import { toFrame } from "../../src/signals.js";

export const METRICS = [
  MetricType.CHEST_BREATHING, MetricType.BREATHING_RATE,                       // altitude, Zen Glide
  MetricType.PULSE_RATE, MetricType.ARTERIAL_PRESSURE_TRACE, MetricType.HRV,  // drum + wings, heart glow, Calm Shield
  MetricType.EDA_TRACE,                                                         // the storm
  MetricType.FACE_LANDMARKS, MetricType.BLINKING, MetricType.TALKING, MetricType.EXPRESSIONS,   // roar/roll/steer, fireball, flame, form
];

export function cameraSource({ video, onStatus } = {}) {
  return {
    kind: "camera",
    async start({ onFrame }) {
      const apiKey = await window.dragon?.key();
      if (!apiKey) throw new Error("No PRESAGE_API_KEY on this computer.");
      const sdk = new SmartSpectraSDK({ apiKey, requestedMetrics: METRICS, enableTelemetry: false, enableAccumulatedOutput: false });
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
      if (video) { video.srcObject = stream; video.classList.add("on"); await video.play().catch(() => {}); }
      const t0 = performance.now();
      sdk.on("metrics", (buf) => {
        const m = decodeMetrics(buf);
        if (!m || m instanceof Uint8Array) return;
        onFrame(toFrame(m), (performance.now() - t0) / 1000);
      });
      sdk.on("validationStatus", (code, ts, hint) => onStatus?.(code, hint));
      sdk.on("error", (code, message) => onStatus?.(code, message));
      sdk.useMediaStream(stream);
      try { await sdk.start(); } catch (e) { stream.getTracks().forEach((x) => x.stop()); throw e; }
      return {
        async stop() {
          await sdk.stop().catch(() => {}); sdk.destroy();
          stream.getTracks().forEach((x) => x.stop());
          if (video) { video.srcObject = null; video.classList.remove("on"); }
        },
      };
    },
  };
}

/** CI: read a recorded video through the same SDK and keep only the frames (numbers), timed by the video clock. */
export async function readVideo(url) {
  const apiKey = await window.dragon?.key();
  const sdk = new SmartSpectraSDK({ apiKey, requestedMetrics: METRICS, enableTelemetry: false, enableAccumulatedOutput: false });
  const video = Object.assign(document.createElement("video"), { src: url, muted: true, playsInline: true });
  await new Promise((r, j) => { video.onloadedmetadata = r; video.onerror = () => j(new Error("cannot open " + url)); });
  const canvas = Object.assign(document.createElement("canvas"), { width: video.videoWidth, height: video.videoHeight });
  const ctx = canvas.getContext("2d");
  let drawing = true;
  const pump = () => { if (!drawing) return; ctx.drawImage(video, 0, 0); video.requestVideoFrameCallback(pump); };
  const frames = [], errors = [];
  sdk.on("metrics", (buf) => {
    const m = decodeMetrics(buf);
    if (!m || m instanceof Uint8Array) return;
    frames.push({ t: Math.round(video.currentTime * 1000) / 1000, frame: toFrame(m) });
  });
  sdk.on("error", (code, message) => errors.push(`${code}: ${message}`));
  const status = {};  // how often each validation code came back (face not found, too dark, ...)
  sdk.on("validationStatus", (code) => { status[code] = (status[code] || 0) + 1; });
  sdk.useMediaStream(canvas.captureStream(30));
  await video.play();
  video.requestVideoFrameCallback(pump);
  await sdk.start();
  await new Promise((r) => { video.onended = r; });
  drawing = false;
  await sdk.stop().catch(() => {}); sdk.destroy();
  return { video: url.split("/").pop(), seconds: video.duration, metrics: METRICS, frames, errors, status };
}
