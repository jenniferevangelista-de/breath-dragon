// Desktop: the camera (with a key) plus touch/keyboard; CI record mode reads a video and saves the frames.
import { mountGame } from "./app.js";
import { cameraSource, readVideo } from "./camera.js";
import { touchSource } from "./sources.js";

(async () => {
  const info = (await window.dragon?.info?.()) ?? {};
  if (info.record) {
    document.querySelector("#note").textContent = "Reading " + info.record;
    try { await window.dragon.save(await readVideo(info.record)); }
    catch (e) { await window.dragon.save({ error: String(e.message || e) }); }
    return;
  }
  const sources = { touch: touchSource(document.querySelector("#stage")) };
  if (info.hasKey) sources.camera = cameraSource({ video: document.querySelector("#self"), onStatus: (c, h) => { const n = document.querySelector("#note"); if (h) n.textContent = h; } });
  mountGame({ sources });
})();
