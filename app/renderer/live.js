// Camera play in any browser (phone or computer): Presage SmartSpectra runs on our server.
// Presage has no browser SDK, so this page sends small JPEG snapshots of the camera to the server,
// the official Node SDK reads them, and the numbers come back. No key on the player's side.
// Frames are not kept: the server drops each one once the SDK has read it.

const LONG_SIDE = 512;      // longest side sent: enough for face + chest, ~12-20 KB a frame
const QUALITY = 0.62;       // ~3-4 Mbit/s at 30 frames a second, fine on phone networks
const FPS = 30;              // the pulse needs a steady frame rate
const MAX_BUFFERED = 600_000;  // on a slow network, skip frames instead of falling behind

export function liveUrl() {
  const q = new URLSearchParams(location.search).get("server");
  if (q) return q.replace(/^http/, "ws").replace(/\/$/, "") + "/live";
  const base = document.querySelector('meta[name="dragon-server"]')?.content;
  if (base) return base.replace(/^http/, "ws").replace(/\/$/, "") + "/live";
  return (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/live";
}

export function liveSource({ video, onStatus, url = liveUrl } = {}) {
  return {
    kind: "camera",
    remote: true,
    async start({ onFrame }) {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser cannot open the camera here (it needs https).");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: FPS } },
      });
      const v = video || document.createElement("video");
      v.muted = true; v.playsInline = true; v.srcObject = stream; v.classList.add("on");
      await v.play().catch(() => {});
      await new Promise((r) => (v.videoWidth ? r() : (v.onloadedmetadata = r)));

      const ws = new WebSocket(typeof url === "function" ? url() : url);
      ws.binaryType = "arraybuffer";
      const t0 = performance.now();
      let stopped = false, timer = 0, busy = 0, isReady = false;
      const cleanup = () => {
        stopped = true; clearInterval(timer);
        stream.getTracks().forEach((x) => x.stop());
        v.srcObject = null; v.classList.remove("on");
      };

      await new Promise((resolve, reject) => {
        const fail = (msg) => { cleanup(); try { ws.close(); } catch {} reject(new Error(msg)); };
        ws.onerror = () => fail("Could not reach the dragon server. Check your internet and try again.");
        ws.onmessage = (ev) => {
          let m; try { m = JSON.parse(ev.data); } catch { return; }
          if (m.type === "ready") { isReady = true; resolve(); ws.onerror = null; }
          else if (m.type === "busy") fail("All dragons are flying right now. Try again in a minute.");
          else if (m.type === "error" && !stopped) { onStatus?.("ERROR", m.message); if (!isReady) fail(m.message || "The reader stopped."); }
          else if (m.type === "frame") onFrame(m.f, (performance.now() - t0) / 1000);
          else if (m.type === "status") onStatus?.(m.code, m.hint);
          else if (m.type === "timeout") onStatus?.("TIMEOUT", "Time's up for this flight.");
        };
      });

      const k = Math.min(1, LONG_SIDE / Math.max(v.videoWidth, v.videoHeight));
      const w = Math.round(v.videoWidth * k) & ~1, h = Math.round(v.videoHeight * k) & ~1;
      const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
      const ctx = canvas.getContext("2d", { alpha: false });
      const shoot = () => {
        // up to two frames encode at once, so a slow encoder still keeps ~30 frames a second
        if (stopped || busy >= 2 || ws.readyState !== 1 || ws.bufferedAmount > MAX_BUFFERED) return;
        busy++;
        const t = performance.now();
        ctx.drawImage(v, 0, 0, w, h);
        canvas.toBlob(async (blob) => {
          busy--;
          if (!blob || stopped || ws.readyState !== 1) return;
          const jpg = new Uint8Array(await blob.arrayBuffer());
          const msg = new Uint8Array(8 + jpg.length);
          new DataView(msg.buffer).setFloat64(0, t, true);
          msg.set(jpg, 8);
          ws.send(msg);
        }, "image/jpeg", QUALITY);
      };
      timer = setInterval(shoot, 1000 / FPS);
      ws.onclose = () => { if (!stopped) { onStatus?.("CLOSED", "The connection to the dragon server dropped. Open the menu to fly again."); cleanup(); } };
      window.__dragonLive = { ws, get sent() { return ws.bufferedAmount; } };

      return {
        async stop() { cleanup(); try { ws.close(); } catch {} },
      };
    },
  };
}
