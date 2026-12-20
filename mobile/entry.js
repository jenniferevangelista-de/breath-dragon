// Android app: Presage on the phone's front camera (native SDK), plus touch, plus the recorded flight.
import { mountGame } from "../app/renderer/app.js";
import { touchSource, replaySource } from "../app/renderer/sources.js";
import { nativeSource } from "../app/renderer/native.js";
import { liveSource } from "../app/renderer/live.js";

(async () => {
  // the game shows the SDK's latest hint while it waits for your breath (see app.js)
  const note = (code, hint) => { window.__dragonHint = { code, hint, at: performance.now() }; };
  const sources = { touch: touchSource(document.querySelector("#stage")) };
  // a build with its own Presage key reads on the phone (native SDK); the public app reads through the
  // dragon server, so nobody has to paste a key
  const server = document.querySelector('meta[name="dragon-server"]')?.content;
  if (window.DragonNative && window.DragonNative.getKey()) sources.camera = nativeSource({ onStatus: note });
  else if (server) sources.camera = liveSource({ video: document.querySelector("#self"), onStatus: note });
  else if (window.DragonNative) sources.camera = nativeSource({ onStatus: note });
  try {
    const r = await fetch("sessions/recorded.json");
    if (r.ok) { const s = await r.json(); if (s.frames?.length) sources.replay = replaySource(s, { videoUrl: "media/revoy_pip.mp4", credit: "David Revoy · CC BY 4.0" }); }
  } catch {}
  mountGame({ sources });
  // every 5 s, one line in logcat with what the game has received (counts only, no images)
  setInterval(() => {
    const s = window.__dragonState; if (!s) return;
    console.log("dragon " + JSON.stringify({ t: Math.round(s.g.t), live: s.c.live, used: s.c.used, form: s.g.form, bpm: s.c.bpm, score: s.g.score, hp: s.g.dragon.hp, over: s.g.over }));
  }, 5000);
})();
