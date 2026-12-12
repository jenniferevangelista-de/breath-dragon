// Drawing: a night woodcut (cordel) in ink and moon-paper, with the dragon as the only spot colour.
// Reads the game and the controls; never changes them.

import { W, H } from "../../src/game.js";
import { FORMS } from "../../src/controls.js";

const INK = "#120f2e", NIGHT = "#1d2257", PAPER = "#f3e6c4", URUCUM = "#e2462b";

export function createRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  const fx = { sparks: [], shake: 0, flash: 0 };
  const stars = Array.from({ length: 70 }, (_, i) => ({ x: (i * 977) % W, y: (i * 431) % (H * 0.55), r: 1 + (i % 3) }));
  const hatch = makeHatch();

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const box = canvas.getBoundingClientRect();
    canvas.width = Math.round(box.width * dpr); canvas.height = Math.round(box.height * dpr);
    // keep the world clear of the signal strip at the bottom
    const strip = document.querySelector("#strip");
    view.pad = strip && strip.offsetParent !== null ? Math.round(strip.getBoundingClientRect().height * dpr) : 0;
  }
  const view = { pad: 0 };

  function burst(x, y, color, n = 18, speed = 300) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
      fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + Math.random() * 0.5, color });
    }
  }

  function events(g) {
    const color = FORMS[g.form].color;
    for (const e of g.events) {
      if (e.type === "kill") burst(e.x, e.y, e.how === "venom" ? FORMS.disgust.color : color, e.big ? 40 : 18, e.big ? 420 : 300);
      if (e.type === "lantern") burst(e.x, e.y, "#ffd36b", 14, 180);
      if (e.type === "hit") { fx.shake = 0.35; fx.flash = 0.25; }
      if (e.type === "roar") fx.shake = 0.25;
      if (e.type === "shieldBreak") burst(g.dragon.x, g.dragon.y, PAPER, 30, 380);
    }
  }

  function draw(g, c, dt) {
    events(g);
    const ch = canvas.height - view.pad;
    const s = Math.min(canvas.width / W, ch / H);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const ox = (canvas.width - W * s) / 2, oy = Math.max(0, (ch - H * s) / 2);
    // letterbox in the sky's own colours, so bars read as more night, not as frame
    ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, canvas.width, oy + H * s * 0.6);
    ctx.fillStyle = INK; ctx.fillRect(0, oy + H * s * 0.6, canvas.width, canvas.height);
    const shake = fx.shake > 0 ? (Math.random() - 0.5) * 18 * fx.shake : 0;
    // wide phones: carry the scenery on into the side bars, so the night doesn't stop at the edges
    if (ox > 1) for (const dx of [-W, W]) { ctx.setTransform(s, 0, 0, s, ox + dx * s, oy); sky(g, c); backdrop(g.t, c); sea(g.t); }
    ctx.setTransform(s, 0, 0, s, ox + shake, oy + shake);
    fx.shake = Math.max(0, fx.shake - dt); fx.flash = Math.max(0, fx.flash - dt);

    sky(g, c); backdrop(g.t, c); sea(g.t);
    for (const v of g.venom) blob(v.x, v.y, 14 * v.life, FORMS.disgust.color, 0.35);
    for (const l of g.lanterns) balloon(l.x, l.y, g.t);
    for (const b of g.bolts) bolt(b);
    for (const e of g.enemies) worry(e, g.t);
    for (const w of g.waves) ring(w, FORMS[g.form].color);
    if (c.flame) flame(g.dragon, g.t, FORMS[g.form].color);
    for (const sh of g.shots) fireball(sh, FORMS[g.form].color);
    dragon(g, c);
    sparks(dt);
    if (c.zen) { ctx.fillStyle = "rgba(120,170,255,0.08)"; ctx.fillRect(0, 0, W, H); }
    if (fx.flash > 0) { ctx.fillStyle = `rgba(226,70,43,${fx.flash})`; ctx.fillRect(0, 0, W, H); }
  }

  function sky(g, c) {
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    const storm = c.storm;
    grd.addColorStop(0, mix(NIGHT, "#2a1238", storm)); grd.addColorStop(1, "#2c3a7a");
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PAPER;
    for (const st of stars) { ctx.globalAlpha = 0.35 + 0.35 * Math.sin(g.t * 2 + st.x); ctx.fillRect(st.x, st.y, st.r, st.r); }
    ctx.globalAlpha = 1;
    // the carved moon: rings like a woodblock
    const mx = 1240, my = 170;
    ctx.fillStyle = PAPER; circle(mx, my, 96); ctx.fill();
    ctx.strokeStyle = "rgba(18,15,46,0.25)"; ctx.lineWidth = 3;
    for (let r = 20; r < 96; r += 14) { ctx.beginPath(); ctx.arc(mx + 8, my - 6, r, 0.3, 2.4); ctx.stroke(); }
    // storm clouds gather only while the EDA proxy is rising
    if (storm > 0.05) {
      ctx.globalAlpha = Math.min(0.9, storm);
      for (let i = 0; i < 5; i++) cloud(((i * 360 - g.t * 40) % (W + 400) + W + 400) % (W + 400) - 200, 90 + (i % 2) * 70, 1 + (i % 3) * 0.3);
      ctx.globalAlpha = 1;
    }
  }

  function backdrop(t, c) {
    // far ridge, then Pão de Açúcar and Morro da Urca, then the near shore: three ink layers with hatching
    layer(t * 12, 560, [[0, 0], [180, -60], [360, -20], [560, -110], [760, -40], [960, -90], [1200, -30], [1400, -80], [1600, 0]], "#1a1846");
    const px = 1500 - ((t * 28) % 2400);
    for (const base of [px, px + 2400]) {
      ink(() => {
        ctx.moveTo(base - 380, 700);
        ctx.bezierCurveTo(base - 360, 560, base - 250, 520, base - 170, 560);
        ctx.bezierCurveTo(base - 120, 590, base - 110, 640, base - 90, 700);
        ctx.moveTo(base - 120, 700);
        ctx.bezierCurveTo(base - 90, 470, base - 40, 300, base + 40, 300);
        ctx.bezierCurveTo(base + 120, 300, base + 150, 470, base + 190, 700);
      }, "#14123a");
      // cable car line: the Rio skyline wink
      ctx.strokeStyle = "rgba(243,230,196,0.35)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(base - 170, 556); ctx.quadraticCurveTo(base - 60, 470, base + 30, 304); ctx.stroke();
    }
    layer(t * 60, 720, [[0, 0], [120, -40], [300, -10], [420, -55], [640, -15], [820, -45], [1000, -5], [1200, -50], [1400, -20], [1600, 0]], "#0f0d29");
  }

  function layer(scroll, baseY, pts, color) {
    const off = -(scroll % W);
    for (const dx of [off, off + W]) {
      ink(() => {
        ctx.moveTo(dx, H);
        for (const [x, y] of pts) ctx.lineTo(dx + x, baseY + y);
        ctx.lineTo(dx + W, H);
      }, color);
    }
  }

  function ink(path, color) {
    ctx.beginPath(); path(); ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.save(); ctx.clip(); ctx.globalAlpha = 0.18; ctx.fillStyle = hatch; ctx.fillRect(0, 0, W, H); ctx.restore();
  }

  function sea(t) {
    ctx.fillStyle = "#0c0a24"; ctx.fillRect(0, 780, W, H - 780);
    ctx.strokeStyle = "rgba(243,230,196,0.28)"; ctx.lineWidth = 3;
    for (let row = 0; row < 4; row++) {
      ctx.beginPath();
      const y = 800 + row * 26, ph = t * (2 + row) + row;
      for (let x = -20; x <= W + 20; x += 40) ctx.quadraticCurveTo(x + 10, y - 8 * Math.sin(ph + x / 90), x + 20, y);
      ctx.stroke();
    }
  }

  function dragon(g, c) {
    const d = g.dragon, form = FORMS[g.form], col = form.color, tr = d.trail;
    if (tr.length < 8) return;
    const blink = d.inv > 0 && Math.floor(g.t * 12) % 2 === 0;
    ctx.save();
    ctx.globalAlpha = g.form === "fear" ? 0.45 : blink ? 0.4 : 1;
    const wing = Math.sin(c.heartPhase * Math.PI * 2);     // wings beat with your pulse
    // body: segments along the trail, with a sine sway; belly in moon-paper, scales hatched
    for (let i = tr.length - 1; i >= 0; i -= 1) {
      const p = tr[i], k = 1 - i / tr.length, r = 10 + 26 * Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.85);
      const sway = Math.sin(g.t * 6 - i * 0.5) * (4 + i * 0.6);
      const x = p.x - i * 18, y = p.y + sway;
      ctx.fillStyle = INK; circle(x, y, r + 4); ctx.fill();
      ctx.fillStyle = col; circle(x, y, r); ctx.fill();
      ctx.fillStyle = PAPER; ctx.globalAlpha *= 0.9; ctx.beginPath(); ctx.ellipse(x, y + r * 0.45, r * 0.8, r * 0.38, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = g.form === "fear" ? 0.45 : blink ? 0.4 : 1;
      if (i % 3 === 0) { ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y - r * 0.2, r * 0.6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
      if (i === 9) wingAt(x, y - r, col, wing, d.roll);
      if (i % 4 === 2 && i > 3) { ctx.fillStyle = INK; spike(x, y - r - 2, 12); }
    }
    // head
    const hx = d.x + 34, hy = d.y + Math.sin(g.t * 6) * 4;
    ctx.save(); ctx.translate(hx, hy); if (d.roll > 0) ctx.rotate((1 - d.roll / 0.7) * Math.PI * 2);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, 0, 52, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, 46, 28, 0, 0, Math.PI * 2); ctx.fill();
    const jaw = c.mouthOpen || c.flame ? 16 : 4;                  // the jaw opens with yours
    ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(18, 4); ctx.lineTo(70, 2 + jaw); ctx.lineTo(18, 14 + jaw); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(10, -10); ctx.quadraticCurveTo(60, -22, 76, -4); ctx.lineTo(16, 6); ctx.fill();
    ctx.fillStyle = PAPER; circle(4, -10, 9); ctx.fill();
    ctx.fillStyle = INK; circle(6, -10, c.blinkOn ? 1.5 : 5); ctx.fill();   // it blinks when you blink
    ctx.strokeStyle = PAPER; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-20, -22); ctx.quadraticCurveTo(-46, -64, -70, -58); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, -24); ctx.quadraticCurveTo(-20, -70, -44, -76); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(52, 8); ctx.bezierCurveTo(70, 40, 40, 60, 20, 80 + Math.sin(g.t * 4) * 8); ctx.stroke();
    ctx.restore();
    // the heart: glows with the pulse wave, beat by beat
    const hx2 = tr[5].x - 5 * 18, hy2 = tr[5].y;
    ctx.globalAlpha = 0.35 + 0.6 * c.heartGlow;
    ctx.fillStyle = URUCUM; heart(hx2, hy2 + 4, 10 + 6 * c.heartGlow);
    ctx.globalAlpha = 1;
    if (d.shield) { ctx.strokeStyle = PAPER; ctx.lineWidth = 4; ctx.setLineDash([14, 10]); circle(d.x - 60, d.y, 130); ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
  }

  function wingAt(x, y, col, beat, roll) {
    ctx.save(); ctx.translate(x, y);
    const lift = -60 - beat * 50;
    ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-40, lift, -110, lift - 10); ctx.quadraticCurveTo(-70, lift * 0.3, -30, 10); ctx.fill();
    ctx.fillStyle = col; ctx.globalAlpha *= 0.85;
    ctx.beginPath(); ctx.moveTo(-4, -4); ctx.quadraticCurveTo(-40, lift + 8, -100, lift - 4); ctx.quadraticCurveTo(-66, lift * 0.3 + 4, -30, 4); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-100 + k * 18, lift - 4 + k * 12); ctx.stroke(); }
    ctx.restore();
  }

  function worry(e, t) {
    const r = e.big ? 58 : 32;
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.fillStyle = INK; ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2, rr = r * (0.82 + 0.25 * Math.sin(a * 5 + t * 7 + e.phase));
      i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.fill();
    ctx.strokeStyle = "rgba(243,230,196,0.5)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = PAPER; circle(-r * 0.3, -r * 0.1, r * 0.2); ctx.fill(); circle(r * 0.2, -r * 0.1, r * 0.2); ctx.fill();
    ctx.fillStyle = URUCUM; circle(-r * 0.32, -r * 0.08, r * 0.09); ctx.fill(); circle(r * 0.18, -r * 0.08, r * 0.09); ctx.fill();
    if (e.big) { ctx.strokeStyle = "#ffd36b"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-30, -r); ctx.lineTo(-10, -r - 26); ctx.lineTo(4, -r - 6); ctx.lineTo(24, -r - 30); ctx.stroke(); }
    ctx.restore();
  }

  function balloon(x, y, t) {
    // a festa junina paper balloon
    ctx.save(); ctx.translate(x, y + Math.sin(t * 2 + x / 100) * 6);
    const glow = ctx.createRadialGradient(0, 4, 4, 0, 4, 58);
    glow.addColorStop(0, "rgba(255,211,107,0.55)"); glow.addColorStop(1, "rgba(255,211,107,0)");
    ctx.fillStyle = glow; circle(0, 4, 58); ctx.fill();
    // diamond-shaped balão junino: four paper panels, ink seams
    const cols = [URUCUM, "#ffd36b", "#4da3ff", "#3ddc97"];
    const top = -34, mid = -6, bot = 26, half = 26;
    for (let i = 0; i < 4; i++) {
      const a = -half + (i * half) / 2, b = -half + ((i + 1) * half) / 2;
      ctx.fillStyle = cols[i]; ctx.beginPath();
      ctx.moveTo(a * 0.25, top); ctx.lineTo(b * 0.25, top); ctx.lineTo(b, mid); ctx.lineTo(b * 0.35, bot); ctx.lineTo(a * 0.35, bot); ctx.lineTo(a, mid); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(-half * 0.25, top); ctx.lineTo(half * 0.25, top); ctx.lineTo(half, mid); ctx.lineTo(half * 0.35, bot); ctx.lineTo(-half * 0.35, bot); ctx.lineTo(-half, mid); ctx.closePath(); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-half, mid); ctx.lineTo(half, mid); ctx.stroke();
    ctx.fillStyle = "#fff3c4"; circle(0, bot + 6, 5 + Math.sin(t * 20) * 1.5); ctx.fill();
    ctx.restore();
  }

  function fireball(sh, col) {
    ctx.fillStyle = col; ctx.globalAlpha = 0.35; circle(sh.x - 18, sh.y, 14); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = INK; circle(sh.x, sh.y, 17); ctx.fill();
    ctx.fillStyle = col; circle(sh.x, sh.y, 13); ctx.fill(); ctx.fillStyle = PAPER; circle(sh.x + 3, sh.y - 3, 5); ctx.fill();
  }

  function flame(d, t, col) {
    for (let i = 0; i < 14; i++) {
      const k = i / 14, x = d.x + 90 + k * 260, spread = 10 + k * 80;
      ctx.globalAlpha = 0.75 - k * 0.5;
      ctx.fillStyle = i % 2 ? col : "#ffd36b";
      circle(x + Math.sin(t * 30 + i) * 6, d.y + 6 + Math.sin(t * 22 + i * 3) * spread * 0.4, 18 + k * 26); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function ring(w, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 10 * (1 - w.r / 600) + 2; ctx.globalAlpha = 1 - w.r / 600;
    circle(w.x, w.y, w.r); ctx.stroke(); ctx.globalAlpha = 1;
  }

  function bolt(b) {
    if (b.warn > 0) { ctx.strokeStyle = `rgba(226,70,43,${0.4 + 0.4 * Math.sin(b.warn * 40)})`; ctx.setLineDash([10, 12]); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x, 0); ctx.lineTo(b.x, H); ctx.stroke(); ctx.setLineDash([]); return; }
    ctx.strokeStyle = "#ffd36b"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(b.x, b.y - 120);
    for (let k = 1; k <= 4; k++) ctx.lineTo(b.x + (k % 2 ? 16 : -16), b.y - 120 + k * 30); ctx.stroke();
  }

  function cloud(x, y, k) { ctx.fillStyle = "#0c0a24"; for (const [dx, dy, r] of [[0, 0, 50], [50, -20, 60], [110, 0, 46], [60, 20, 50]]) { circle(x + dx * k, y + dy * k, r * k); ctx.fill(); } }
  function blob(x, y, r, col, a) { ctx.globalAlpha = a; ctx.fillStyle = col; circle(x, y, r); ctx.fill(); ctx.globalAlpha = 1; }
  function spike(x, y, h) { ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x, y - h); ctx.lineTo(x + 8, y); ctx.fill(); }
  function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); }
  function heart(x, y, r) { ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 2, y - r * 0.4, x - r * 0.6, y - r * 1.8, x, y - r * 0.6); ctx.bezierCurveTo(x + r * 0.6, y - r * 1.8, x + r * 2, y - r * 0.4, x, y + r); ctx.fill(); }

  function sparks(dt) {
    for (const p of fx.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt; }
    fx.sparks = fx.sparks.filter((p) => p.life > 0);
    for (const p of fx.sparks) { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.color; ctx.fillRect(p.x - 3, p.y - 3, 6, 6); }
    ctx.globalAlpha = 1;
  }

  function makeHatch() {
    const c = document.createElement("canvas"); c.width = c.height = 16;
    const g = c.getContext("2d"); g.strokeStyle = PAPER; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(0, 16); g.lineTo(16, 0); g.moveTo(-4, 4); g.lineTo(4, -4); g.moveTo(12, 20); g.lineTo(20, 12); g.stroke();
    return ctx.createPattern(c, "repeat");
  }

  return { draw, resize };
}

function mix(a, b, k) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(v + (pb[i] - v) * Math.max(0, Math.min(1, k))).toString(16).padStart(2, "0")).join("");
}
