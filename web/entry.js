// Web: camera play through the dragon server (Presage SDK runs there), plus touch and a recorded real flight.
import { mountGame } from "../app/renderer/app.js";
import { touchSource, replaySource } from "../app/renderer/sources.js";
import { liveSource, liveUrl } from "../app/renderer/live.js";

(async () => {
  const note = (code, hint) => { window.__dragonHint = { code, hint, at: performance.now() }; };
  const sources = {};
  // the camera button shows only when the dragon server answers and has its Presage key
  try {
    const health = liveUrl().replace(/^ws/, "http").replace(/\/live$/, "/health");
    const r = await fetch(health, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (r.ok && (await r.json()).key) sources.camera = liveSource({ video: document.querySelector("#self"), onStatus: note });
  } catch {}
  sources.touch = touchSource(document.querySelector("#stage"));
  try {
    const r = await fetch("sessions/recorded.json");
    if (r.ok) { const s = await r.json(); if (s.frames?.length) sources.replay = replaySource(s, { videoUrl: "media/revoy_pip.mp4", credit: "David Revoy · CC BY 4.0" }); }
  } catch {}
  mountGame({ sources, apk: sources.camera ? null : "breath-dragon.apk" });
})();
