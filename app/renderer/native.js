// Phone app: the Presage SmartSpectra Android SDK runs natively and hands every metrics payload to this page.
// The bridge (window.DragonNative) is added by the Android app; the page never sees camera frames.
import { toFrame } from "../../src/signals.js";

export function nativeSource({ onStatus } = {}) {
  const N = window.DragonNative;
  return {
    kind: "camera",
    needsKey: () => !N.getKey(),
    setKey: (k) => N.saveKey(String(k || "").trim()),
    async start({ onFrame }) {
      if (!N.getKey()) throw new Error("Paste your Presage API key to fly with the camera.");
      const t0 = performance.now();
      window.__dragonMetrics = (m) => onFrame(toFrame(m), (performance.now() - t0) / 1000);
      window.__dragonStatus = (code, hint) => onStatus?.(code, hint);
      await new Promise((resolve, reject) => {
        window.__dragonStarted = (err) => (err ? reject(new Error(err)) : resolve());
        N.start();
      });
      return { async stop() { N.stop(); window.__dragonMetrics = null; window.__dragonStatus = null; } };
    },
  };
}
