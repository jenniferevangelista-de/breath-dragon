// Where the frames come from. All three give the game the same kind of frame (see src/signals.js).
//  - camera: Presage SmartSpectra on the live camera (desktop app)
//  - touch:  your finger or keyboard stands in for the body, to try the game on a phone
//  - replay: numbers recorded from a real SmartSpectra session, played back
import { fakeFace } from "../../src/face.js";

/** Touch / keyboard. Hold = breathe in. Tap = blink. Swipe up = roar. Two fingers = talk (flame). Keys 1-8 = expressions. */
export function touchSource(el) {
  return {
    kind: "touch",
    // a finger can't have a pulse: these are made up in touch mode, and the game labels them "sim"
    simulated: ["rate", "pulse", "wave"],
    async start({ onFrame }) {
      const t0 = performance.now();
      let held = false, level = 0, flame = false, mouth = 0, roll = 0, form = null, pulse = 74, blinkUntil = 0;
      let downY = null, rate = 14, lastFlip = 0, flips = [];
      const now = () => (performance.now() - t0) / 1000;
      const blink = () => { blinkUntil = now() + 0.12; };
      const roar = () => { mouth = 0.8; setTimeout(() => (mouth = 0), 500); };
      const ptrs = new Set();
      const down = (e) => {
        ptrs.add(e.pointerId);
        if (ptrs.size >= 2) { flame = true; held = false; return; }
        held = true; downY = e.clientY;
        if (e.clientX > window.innerWidth * 0.6) blink();
      };
      const move = (e) => { if (downY !== null && downY - e.clientY > 90) { roar(); downY = null; } };
      const up = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) flame = false; if (!ptrs.size) { held = false; downY = null; } };
      const keys = (e, isDown) => {
        if (e.repeat) return;
        if (e.code === "Space") { held = isDown; e.preventDefault(); }
        if (!isDown) { if (e.key === "t" || e.key === "T") flame = false; return; }
        if (e.key === "f" || e.key === "F") blink();
        if (e.key === "r" || e.key === "R") roar();
        if (e.key === "t" || e.key === "T") flame = true;
        if (e.key === "b" || e.key === "B") { roll = 0.5; setTimeout(() => (roll = 0), 300); }
        const n = "12345678".indexOf(e.key);
        if (n >= 0) form = ["neutral", "happy", "angry", "sad", "fear", "surprise", "disgust", "contempt"][n];
      };
      const kd = (e) => keys(e, true), ku = (e) => keys(e, false);
      el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
      window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
      const id = setInterval(() => {
        const t = now();
        const prev = level;
        level += ((held ? 1 : -1) - level) * 0.12;   // a breath: rises while held, falls when released
        if (Math.sign(level - prev) !== lastFlip && Math.abs(level - prev) > 1e-3) {   // estimate breaths per minute from the finger
          lastFlip = Math.sign(level - prev); if (lastFlip > 0) { flips.push(t); flips = flips.filter((x) => t - x < 30); if (flips.length > 2) rate = (60 * (flips.length - 1)) / (flips.at(-1) - flips[0]); }
        }
        onFrame({
          breathTrace: [{ v: level }], breathRate: rate, breathConf: 80,
          pulse, pulseConf: 80, pulseWave: [{ v: Math.max(0, Math.sin(t * Math.PI * 2 * pulse / 60)) ** 3 }],
          blink: t < blinkUntil, talking: flame,
          landmarks: fakeFace({ mouth, roll }),
          ...(form ? { expression: { name: form, conf: 90, stable: true } } : {}),
        }, t);
      }, 33);
      return {
        async stop() {
          clearInterval(id);
          el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
          window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku);
        },
      };
    },
  };
}

/** Plays a recorded session: [{t, frame}] with the same frames the camera source gives. */
export function replaySource(session, { videoUrl = null, credit = "" } = {}) {
  return {
    kind: "replay", videoUrl, credit,
    async start({ onFrame, video = null }) {
      // Start at the first recorded frame: the SDK needs some warm-up seconds before it sends anything.
      // With the source video on screen, the clock IS the video, so the face and the dragon move together.
      const lead = session.frames[0]?.t || 0, end = session.frames[session.frames.length - 1]?.t || lead;
      let t0 = performance.now(), i = 0, stopped = false, offset = 0, useVideo = false;
      if (video && videoUrl) {
        // H.264 where the browser has it (Safari, Chrome on phones), VP9 WebM elsewhere
        video.src = video.canPlayType('video/mp4; codecs="avc1.42E01E"') ? videoUrl : videoUrl.replace(/\.mp4$/, ".webm"); video.muted = true; video.playsInline = true; video.hidden = false;
        // the clip is cut to start at the first recorded frame, so no seeking is needed (works on any host)
        try { await new Promise((ok, no) => { video.onloadedmetadata = ok; video.onerror = no; }); await video.play(); useVideo = true; } catch { video.hidden = true; }
      }
      const restart = () => { offset += end - lead + 0.5; i = 0; t0 = performance.now(); if (useVideo) { video.currentTime = 0; video.play().catch(() => {}); } };
      const loop = () => {
        if (stopped) return;
        const t = useVideo ? lead + video.currentTime : lead + (performance.now() - t0) / 1000;
        while (i < session.frames.length && session.frames[i].t <= t) { onFrame(session.frames[i].frame, session.frames[i].t + offset); i++; }
        if (i >= session.frames.length || (useVideo && video.ended)) restart();   // loop the recording
        setTimeout(loop, 16);
      };
      loop();
      return { usingVideo: useVideo, async stop() { stopped = true; if (video) { video.pause(); video.hidden = true; video.removeAttribute("src"); video.load(); } } };
    },
  };
}
