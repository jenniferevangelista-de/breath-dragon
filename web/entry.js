// Web: no SDK in a browser, so touch/keyboard play, plus a recorded real Presage flight when one exists.
import { mountGame } from "../app/renderer/app.js";
import { touchSource, replaySource } from "../app/renderer/sources.js";

(async () => {
  const sources = { touch: touchSource(document.querySelector("#stage")) };
  try {
    const r = await fetch("sessions/recorded.json");
    if (r.ok) { const s = await r.json(); if (s.frames?.length) sources.replay = replaySource(s); }
  } catch {}
  mountGame({ sources });
})();
