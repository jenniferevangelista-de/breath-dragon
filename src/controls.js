// Every SmartSpectra signal becomes one dragon control. Pure and stateful: feed frames, read controls.
//
//   breathing trace     -> altitude          (breathe in: rise, breathe out: glide down)
//   breathing rate      -> Slow Wings        (8 a minute or slower, held 8 s and not while talking: slow motion, double lantern points)
//   pulse rate          -> wing beat + drum  (the music's tempo IS your heart; no pulse read yet: no beat at all)
//   pulse wave          -> the dragon's glowing heart, beat by beat
//   HRV (RMSSD)         -> Calm Shield       (steadier heart rhythm charges it)
//   EDA proxy           -> the storm         (rising arousal gathers thunderclouds; calming clears them)
//   blinking            -> fireball
//   talking             -> flame stream      (talk, sing or hum: the dragon breathes fire)
//   mouth wide open     -> ROAR              (clears everything nearby)
//   head turn (yaw)     -> fly forward/back
//   head tilt (roll)    -> barrel roll       (dodge)
//   expression          -> the dragon's form (8 forms, one per expression)
import { pose } from "./face.js";

export const CONF = 50;
export const FORMS = {
  neutral: { color: "#3ddc97", name: { pt: "Jade", en: "Jade" }, power: { pt: "equilibrado", en: "balanced" } },
  happy: { color: "#ffcf3f", name: { pt: "Ouro", en: "Gold" }, power: { pt: "pontos em dobro", en: "double points" } },
  angry: { color: "#ff4d3d", name: { pt: "Brasa", en: "Ember" }, power: { pt: "fogo atravessa tudo", en: "fire pierces" } },
  sad: { color: "#4da3ff", name: { pt: "Chuva", en: "Rain" }, power: { pt: "cura devagar", en: "slow healing" } },
  fear: { color: "#c9c9ff", name: { pt: "Fantasma", en: "Ghost" }, power: { pt: "atravessa inimigos", en: "phases through" } },
  surprise: { color: "#ff7ad9", name: { pt: "Relâmpago", en: "Lightning" }, power: { pt: "velocidade", en: "speed burst" } },
  disgust: { color: "#9be15d", name: { pt: "Veneno", en: "Venom" }, power: { pt: "rastro venenoso", en: "venom trail" } },
  contempt: { color: "#a36bff", name: { pt: "Eclipse", en: "Eclipse" }, power: { pt: "tiros teleguiados", en: "homing shots" } },
};

export function createControls({ invertBreath = false, longBlink = false, formHold = 1.5 } = {}) {
  return {
    invertBreath, longBlink, formHold, live: false,
    t: 0,
    trace: [], lift: 0,
    breathRate: null, zen: false, rates: [], lastTalk: -9, rateWhileTalking: 0,
    bpm: null, heartPhase: 0, wave: [], heartGlow: 0,
    calm: 0, shieldCharge: 0,
    eda: [], storm: 0,
    blinkOn: false, blinkStart: 0, blinkFired: false, lastFire: -9, fire: 0,
    talking: false, flame: false,
    mouth: 0, mouthOpen: false, lastRoar: -9, roar: 0,
    yaw: 0, roll: 0, rolling: false, lastRoll: -9, barrel: 0,
    form: "neutral", formSince: 0, lastExpr: -9, cand: null, candSince: 0, seenForms: {},
    used: { breath: 0, rate: 0, pulse: 0, wave: 0, hrv: 0, eda: 0, blink: 0, talking: 0, mouth: 0, head: 0, expression: 0 },
  };
}

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const keep = (arr, tMin) => { while (arr.length && arr[0].t < tMin) arr.shift(); };

/**
 * @param c controls from createControls
 * @param f frame from toFrame (any subset of fields)
 * @param t seconds since the flight started
 * Edge-triggered actions (fire, roar, barrel) are counters: the game compares them with what it already used.
 */
export function feed(c, f, t) {
  c.t = t;
  if (f && Object.keys(f).length) c.live = true;
  if (f.talking) c.lastTalk = t;
  if (f.breathTrace?.length) {
    c.used.breath++;
    for (const p of f.breathTrace) c.trace.push({ t, v: c.invertBreath ? -p.v : p.v });
    keep(c.trace, t - 12);
    const vs = c.trace.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs);
    const now = c.trace[c.trace.length - 1].v;
    c.lift = hi - lo > 1e-9 ? clamp(((now - lo) / (hi - lo)) * 2 - 1, -1, 1) : 0;
  }
  // Breathing rate is only trusted when it holds: two or more confident readings over 8 s or more, all slow,
  // and none taken while talking (talking breaks the breathing pattern the rate is read from).
  if (Number.isFinite(f.breathRate) && (f.breathConf ?? 0) >= CONF && t - c.lastTalk <= 3) c.rateWhileTalking++;
  if (Number.isFinite(f.breathRate) && (f.breathConf ?? 0) >= CONF && t - c.lastTalk > 3) {
    c.used.rate++; c.breathRate = f.breathRate;
    c.rates.push({ t, v: f.breathRate }); keep(c.rates, t - 15);
  }
  keep(c.rates, t - 15);
  c.zen = t - c.lastTalk > 3 && c.rates.length >= 2 && c.rates[c.rates.length - 1].t - c.rates[0].t >= 8 && c.rates.every((r) => r.v <= 8);
  if (Number.isFinite(f.pulse) && (f.pulseConf ?? 0) >= CONF) { c.used.pulse++; c.bpm = clamp(f.pulse, 40, 160); }
  if (f.pulseWave?.length) {
    c.used.wave++;
    for (const p of f.pulseWave) c.wave.push({ t, v: p.v });
    keep(c.wave, t - 4);
    const vs = c.wave.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs);
    c.heartGlow = hi - lo > 1e-9 ? (c.wave[c.wave.length - 1].v - lo) / (hi - lo) : 0.5;
  }
  if (f.hrv && (f.hrv.conf ?? 0) >= CONF && Number.isFinite(f.hrv.rmssd)) {
    c.used.hrv++;
    c.calm = clamp((f.hrv.rmssd - 15) / 45, 0, 1);   // ~15 ms tense … ~60 ms very steady
  }
  if (f.eda?.length) {
    c.used.eda++;
    for (const p of f.eda) c.eda.push({ t, v: p.v });
    keep(c.eda, t - 20);
    if (c.eda.length >= 2) {
      const a = c.eda[0], b = c.eda[c.eda.length - 1], vs = c.eda.map((p) => p.v);
      const span = Math.max(...vs) - Math.min(...vs) || 1;
      c.storm = clamp((b.v - a.v) / span, 0, 1);       // rising: storm gathers; flat or falling: it clears
    }
  }
  if (f.blink !== undefined) {
    if (f.blink && !c.blinkOn) { c.blinkStart = t; c.blinkFired = false; }
    if (c.longBlink) {
      // accessibility: only a deliberate blink (eyes closed 0.5 s) fires, so ordinary blinking doesn't
      if (f.blink && !c.blinkFired && t - c.blinkStart >= 0.5) { c.fire++; c.lastFire = t; c.used.blink++; c.blinkFired = true; }
    } else if (f.blink && !c.blinkOn && t - c.lastFire >= 0.25) { c.fire++; c.lastFire = t; c.used.blink++; }
    c.blinkOn = f.blink;
  }
  if (f.talking !== undefined) { c.talking = f.talking; c.flame = f.talking; if (f.talking) c.used.talking++; }
  if (f.landmarks) {
    const p = pose(f.landmarks);
    if (p) {
      c.used.head++;
      c.mouth = p.mouth; c.yaw = clamp(p.yaw * 2.5, -1, 1); c.roll = p.roll;
      const open = p.mouth > 0.45 && !c.talking;
      if (open && !c.mouthOpen && t - c.lastRoar >= 4) { c.roar++; c.lastRoar = t; c.used.mouth++; }
      c.mouthOpen = p.mouth > 0.45;
      const tilted = Math.abs(p.roll) > 0.3;
      if (tilted && !c.rolling && t - c.lastRoll >= 1) { c.barrel++; c.lastRoll = t; }
      c.rolling = tilted;
    }
  }
  if (f.expression && f.expression.conf >= CONF && f.expression.stable && FORMS[f.expression.name]) {
    const n = f.expression.name;
    c.used.expression++; c.lastExpr = t;
    if (n === c.form) { c.cand = null; c.seenForms[n] = true; }
    else if (c.cand !== n) { c.cand = n; c.candSince = t; }
    if (c.cand === n && t - c.candSince >= c.formHold) { c.form = n; c.formSince = t; c.cand = null; c.seenForms[n] = true; }   // a face held 1.5 s, not a flicker
  } else if (t - c.lastExpr > 3 && c.form !== "neutral") { c.form = "neutral"; c.formSince = t; c.cand = null; }
  return c;
}

/** Advance time-only things (heartbeat, shield charge). Returns the number of heartbeats in this step. */
export function tick(c, dt) {
  if (!c.bpm) { if (c.shieldCharge < 1) c.shieldCharge = clamp(c.shieldCharge + (c.calm > 0.5 ? dt / 8 : -dt / 30), 0, 1); return 0; }
  c.heartPhase += (dt * c.bpm) / 60;
  const beats = Math.floor(c.heartPhase);
  c.heartPhase -= beats;
  if (c.shieldCharge < 1) c.shieldCharge = clamp(c.shieldCharge + (c.calm > 0.5 ? dt / 8 : -dt / 30), 0, 1);   // once full, it waits
  return beats;
}
