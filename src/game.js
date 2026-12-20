// The flight itself: a pure simulation the screen only draws. Same controls in -> same world out (seeded).
// Battle: worry-wisps and storm spirits fly at you. Zen Glide: no enemies, only lanterns, guided by your breath.

import { tick, FORMS } from "./controls.js";

export const W = 1600, H = 900;

export function rng(seed = 7) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

export const ZEN_SESSION = 120;   // a Zen Glide session is two minutes, then a calm summary

export function createGame({ mode = "battle", seed = 7, waitForSignal = false } = {}) {
  return {
    mode, rand: rng(seed), t: 0, flightT: 0, over: false, waitForSignal,
    dragon: { x: 360, y: H / 2, hp: 3, maxHp: 5, inv: 0, roll: 0, shield: false, heal: 0, trail: [] },
    shots: [], enemies: [], lanterns: [], bolts: [], venom: [], waves: [],
    seen: { fire: 0, roar: 0, barrel: 0 }, form: "neutral",
    score: 0, combo: 1, comboT: 0, spawnT: 1.5, lanternT: 2, boltT: 3,
    events: [],
    stats: { kills: 0, fireballs: 0, roars: 0, rolls: 0, flameS: 0, zenS: 0, calmS: 0, lanterns: 0, hits: 0, heartbeats: 0, forms: {} },
  };
}

const hit = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r;

function kill(g, e, how) {
  e.dead = true;
  g.stats.kills++;
  g.score += (e.big ? 500 : 100) * g.combo * (g.form === "happy" ? 2 : 1);
  g.combo = Math.min(8, g.combo + 1); g.comboT = 3;
  g.events.push({ type: "kill", x: e.x, y: e.y, big: e.big, how });
}

function damage(g, e, amount, how) {
  if (e.dead) return;
  e.hp -= amount;
  if (e.hp <= 0) kill(g, e, how);
}

function hurt(g) {
  const d = g.dragon;
  if (d.inv > 0 || d.roll > 0 || g.form === "fear") return;
  if (d.shield) { d.shield = false; d.inv = 1; g.events.push({ type: "shieldBreak" }); return; }
  d.hp--; d.inv = 1.5; g.combo = 1; g.stats.hits++;
  g.events.push({ type: "hit" });
  if (d.hp <= 0) { g.over = true; g.events.push({ type: "over" }); }
}

/** One step. `c` is the controls object (createControls/feed); dt in seconds. */
export function step(g, c, dt) {
  if (g.over) return g;
  g.events = [];
  const d = g.dragon;
  g.stats.heartbeats += tick(c, dt);
  for (const k in c.seenForms) g.stats.forms[k] = true;
  if (g.form !== c.form) { g.form = c.form; g.events.push({ type: "form", form: c.form }); }
  // warm-up: with a camera, nothing attacks until your breath is read, because breath is what steers the dragon
  const ready = !g.waitForSignal || c.used.breath > 0;
  if (ready) g.flightT += dt;
  if (g.mode === "zen" && g.flightT >= ZEN_SESSION) { g.over = true; g.events.push({ type: "over" }); return g; }
  const slow = c.zen ? 0.55 : 1, fast = g.form === "surprise" ? 1.35 : 1;
  const wdt = dt * slow * fast;
  g.t += dt;
  if (c.zen) g.stats.zenS += dt;
  if (c.calm > 0.5) g.stats.calmS += dt;

  // the dragon: breath sets altitude, head turn sets how far forward it flies
  // kept clear of the HUD: the top band holds hearts, score and the form name
  const ty = Math.max(190, Math.min(H - 240, H / 2 - c.lift * H * 0.36)), tx = 360 + c.yaw * 240;
  d.y += (ty - d.y) * Math.min(1, dt * 3.2);
  d.x += (tx - d.x) * Math.min(1, dt * 2.5);
  d.trail.unshift({ x: d.x, y: d.y }); if (d.trail.length > 28) d.trail.length = 28;
  d.inv = Math.max(0, d.inv - dt); d.roll = Math.max(0, d.roll - dt);
  if (c.shieldCharge >= 1 && !d.shield) { d.shield = true; c.shieldCharge = 0; g.events.push({ type: "shield" }); }
  if (g.form === "sad") { d.heal += dt; if (d.heal >= 12) { d.heal = 0; if (d.hp < d.maxHp) { d.hp++; g.events.push({ type: "heal" }); } } }

  // actions from the face
  for (; g.seen.fire < c.fire; g.seen.fire++) {
    g.shots.push({ x: d.x + 70, y: d.y, vx: 1000, vy: 0, pierce: g.form === "angry", homing: g.form === "contempt", life: 2 });
    g.stats.fireballs++; g.events.push({ type: "fire" });
  }
  for (; g.seen.roar < c.roar; g.seen.roar++) {
    g.stats.roars++; g.waves.push({ x: d.x, y: d.y, r: 0 }); g.events.push({ type: "roar" });
    for (const e of g.enemies) if (hit(e, d, 420)) damage(g, e, 99, "roar");
    for (const b of g.bolts) if (hit(b, d, 420)) b.dead = true;
  }
  for (; g.seen.barrel < c.barrel; g.seen.barrel++) { d.roll = 0.7; g.stats.rolls++; g.events.push({ type: "barrel" }); }
  if (c.flame) {
    g.stats.flameS += dt;
    for (const e of g.enemies) {
      const dx = e.x - d.x, dy = Math.abs(e.y - d.y);
      if (dx > 0 && dx < 300 && dy < 50 + dx * 0.35) damage(g, e, dt * 4, "flame");
    }
  }
  if (g.form === "disgust" && g.t % 0.15 < dt) g.venom.push({ x: d.x - 40, y: d.y, life: 3 });

  // spawning
  if (g.mode === "battle" && ready) {
    g.spawnT -= wdt;
    if (g.spawnT <= 0) {
      const big = g.rand() < Math.min(0.25, 0.04 + g.t / 600);
      g.enemies.push({ x: W + 60, y: 190 + g.rand() * (H - 360), vx: -(220 + g.rand() * 120 + g.t * 1.5), phase: g.rand() * 6, big, hp: big ? 5 : 1 });
      g.spawnT = Math.max(0.35, 1.6 - g.t / 90) * (0.6 + g.rand() * 0.8);
    }
    g.boltT -= wdt;
    if (c.storm > 0.35 && g.boltT <= 0) {   // the storm only exists while arousal is rising
      g.bolts.push({ x: d.x + 200 + g.rand() * 700, y: -20, vy: 650, warn: 0.6 });
      g.boltT = 2.2 - c.storm;
    }
  }
  g.lanternT -= wdt;
  if (g.lanternT <= 0) {
    g.lanterns.push({ x: W + 40, y: 200 + g.rand() * (H - 360), vx: -160 });
    g.lanternT = g.mode === "zen" ? 1.1 : 3.5;
  }

  // movement and collisions
  for (const s of g.shots) {
    if (s.homing) {
      const tgt = g.enemies.filter((e) => !e.dead && e.x > s.x).sort((a, b) => a.x - b.x)[0];
      if (tgt) s.vy += Math.sign(tgt.y - s.y) * 2200 * dt;
    }
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    for (const e of g.enemies) if (!e.dead && hit(s, e, e.big ? 70 : 40)) { damage(g, e, 1, "fireball"); if (!s.pierce) { s.life = 0; break; } }
  }
  for (const e of g.enemies) {
    e.phase += wdt * 3; e.x += e.vx * wdt; e.y += Math.sin(e.phase) * 60 * wdt;
    if (!e.dead && hit(e, d, e.big ? 80 : 50)) { hurt(g); if (g.form !== "fear") e.dead = true; }
    for (const v of g.venom) if (!e.dead && hit(e, v, 50)) damage(g, e, dt * 3, "venom");
  }
  for (const b of g.bolts) {
    if (b.warn > 0) { b.warn -= wdt; continue; }
    b.y += b.vy * wdt; if (!b.dead && hit(b, d, 45)) { b.dead = true; hurt(g); }
  }
  for (const l of g.lanterns) {
    l.x += l.vx * wdt;
    if (!l.got && hit(l, d, 70)) {
      l.got = true; g.stats.lanterns++;
      g.score += 50 * (g.form === "happy" ? 2 : 1) * (c.zen ? 2 : 1);
      g.events.push({ type: "lantern", x: l.x, y: l.y });
    }
  }
  for (const w of g.waves) w.r += 1400 * dt;
  for (const v of g.venom) v.life -= dt;
  g.comboT -= dt; if (g.comboT <= 0) g.combo = 1;

  g.shots = g.shots.filter((s) => s.life > 0 && s.x < W + 50 && s.y > -50 && s.y < H + 50);
  g.enemies = g.enemies.filter((e) => !e.dead && e.x > -100);
  g.bolts = g.bolts.filter((b) => !b.dead && b.y < H + 40);
  g.lanterns = g.lanterns.filter((l) => !l.got && l.x > -60);
  g.waves = g.waves.filter((w) => w.r < 600);
  g.venom = g.venom.filter((v) => v.life > 0);
  return g;
}

export { FORMS };
