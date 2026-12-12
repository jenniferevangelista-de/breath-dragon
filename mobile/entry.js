// Android app: Presage on the phone's front camera (native SDK), plus touch, plus the recorded flight.
import { mountGame } from "../app/renderer/app.js";
import { touchSource, replaySource } from "../app/renderer/sources.js";
import { nativeSource } from "../app/renderer/native.js";

(async () => {
  const note = (h) => { if (h) document.querySelector("#note").textContent = h; };
  const sources = { touch: touchSource(document.querySelector("#stage")) };
  if (window.DragonNative) sources.camera = nativeSource({ onStatus: (code, hint) => note(hint) });
  try {
    const r = await fetch("sessions/recorded.json");
    if (r.ok) { const s = await r.json(); if (s.frames?.length) sources.replay = replaySource(s); }
  } catch {}
  mountGame({ sources });
})();
