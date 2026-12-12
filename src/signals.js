// One decoded SmartSpectra `metrics` payload -> one plain frame with every signal the game uses.
// Pure (no SDK import), so it is tested with hand-written payloads.

export function microseconds(ts) {
  if (ts === null || ts === undefined) return null;
  if (typeof ts === "number") return ts;
  if (typeof ts === "bigint") return Number(ts);
  if (typeof ts.toNumber === "function") return ts.toNumber();
  if (typeof ts.low === "number" && typeof ts.high === "number") return ts.high * 2 ** 32 + (ts.low >>> 0);
  const n = Number(ts);
  return Number.isFinite(n) ? n : null;
}

const newest = (a) => (Array.isArray(a) && a.length ? a[a.length - 1] : null);
const series = (a) => (a ?? []).filter((s) => Number.isFinite(s?.value)).map((s) => ({ us: microseconds(s.timestamp), v: s.value }));

// ExpressionType from the SDK's protobuf: 0 unspecified … 8 surprise.
export const EXPRESSIONS = [null, "angry", "contempt", "disgust", "fear", "happy", "neutral", "sad", "surprise"];

/**
 * @returns a frame; every field is optional because each payload carries only what is new.
 * breathRate/breathConf, breathTrace[{us,v}], pulse/pulseConf, pulseWave[{us,v}] (arterial pressure trace),
 * hrv{rmssd,sdnn,baevsky,conf,stable}, blink, talking, expression{name,conf,stable,scores}, landmarks[{x,y}], eda[{us,v}]
 */
export function toFrame(m) {
  const f = {};
  if (!m || typeof m !== "object") return f;
  const br = newest(m.breathing?.rate);
  if (br && Number.isFinite(br.value)) { f.breathRate = br.value; f.breathConf = br.confidence ?? 0; }
  const bt = series(m.breathing?.upperTrace);
  if (bt.length) f.breathTrace = bt;

  const pr = newest(m.cardio?.pulseRate);
  if (pr && Number.isFinite(pr.value)) { f.pulse = pr.value; f.pulseConf = pr.confidence ?? 0; }
  const ap = series(m.cardio?.arterialPressureTrace);
  if (ap.length) f.pulseWave = ap;
  const h = newest(m.cardio?.hrv);
  if (h) f.hrv = { rmssd: h.rmssd ?? null, sdnn: h.sdnn ?? null, baevsky: h.baevsky ?? null, conf: h.confidence ?? 0, stable: !!h.stable };

  const bl = newest(m.face?.blinking);
  if (bl) f.blink = !!bl.detected;
  const tk = newest(m.face?.talking);
  if (tk) f.talking = !!tk.detected;
  const ex = newest(m.face?.expression);
  if (ex?.scores?.length) {
    const scores = {};
    for (const s of ex.scores) if (EXPRESSIONS[s.type]) scores[EXPRESSIONS[s.type]] = s.confidence ?? 0;
    const top = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
    if (top) f.expression = { name: top[0], conf: top[1], stable: !!ex.stable, scores };
  }
  const lm = newest(m.face?.landmarks);
  if (lm?.value?.length) f.landmarks = lm.value.map((p) => ({ x: p.x ?? 0, y: p.y ?? 0 }));

  const eda = series(m.eda?.trace);
  if (eda.length) f.eda = eda;
  return f;
}
