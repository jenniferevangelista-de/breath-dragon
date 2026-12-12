import { test } from "node:test";
import assert from "node:assert/strict";
import { toFrame } from "../src/signals.js";
import { pose, fakeFace } from "../src/face.js";
import { createControls, feed, tick } from "../src/controls.js";

test("every signal in a SmartSpectra payload lands in the frame", () => {
  const ts = (n) => ({ low: n, high: 0 });
  const f = toFrame({
    breathing: { rate: [{ value: 7, confidence: 90 }], upperTrace: [{ value: 0.3, timestamp: ts(1) }] },
    cardio: { pulseRate: [{ value: 66, confidence: 80 }], arterialPressureTrace: [{ value: 1.2, timestamp: ts(2) }], hrv: [{ rmssd: 52, sdnn: 40, baevsky: 90, confidence: 70, stable: true }] },
    face: { blinking: [{ detected: true }], talking: [{ detected: false }], landmarks: [{ value: fakeFace({ mouth: 0.6 }) }],
      expression: [{ stable: true, scores: [{ type: 5, confidence: 81 }, { type: 6, confidence: 12 }] }] },
    eda: { trace: [{ value: 0.4, timestamp: ts(3) }] },
  });
  assert.equal(f.breathRate, 7); assert.equal(f.pulse, 66); assert.equal(f.hrv.rmssd, 52);
  assert.equal(f.blink, true); assert.equal(f.talking, false);
  assert.equal(f.expression.name, "happy"); assert.equal(f.landmarks.length, 478);
  assert.deepEqual(f.pulseWave, [{ us: 2, v: 1.2 }]); assert.deepEqual(f.eda, [{ us: 3, v: 0.4 }]);
});

test("face geometry reads mouth, head turn and tilt", () => {
  const p = pose(fakeFace({ mouth: 0.6, yaw: 0.2, roll: 0.4 }));
  assert.ok(Math.abs(p.mouth - 0.6) < 1e-9);
  assert.ok(Math.abs(p.roll - 0.4) < 1e-9);
  assert.ok(p.yaw > 0.15);
  assert.equal(pose([{ x: 1, y: 1 }]), null);
});

test("breathing in lifts the dragon, breathing out lowers it", () => {
  const c = createControls();
  for (let i = 0; i <= 40; i++) feed(c, { breathTrace: [{ v: Math.sin(i / 40 * Math.PI) }] }, i * 0.1);
  feed(c, { breathTrace: [{ v: 1 }] }, 4.1); assert.ok(c.lift > 0.9);
  feed(c, { breathTrace: [{ v: 0 }] }, 4.2); assert.ok(c.lift < -0.9);
  const inv = createControls({ invertBreath: true });
  feed(inv, { breathTrace: [{ v: 0 }] }, 0); feed(inv, { breathTrace: [{ v: 1 }] }, 0.1);
  assert.ok(inv.lift < -0.9);
});

test("a blink fires once, a held blink does not machine-gun", () => {
  const c = createControls();
  for (let t = 1; t < 2; t += 0.1) feed(c, { blink: true }, t);      // eyes held shut for a second
  assert.equal(c.fire, 1);
  feed(c, { blink: false }, 2); feed(c, { blink: true }, 2.05);       // a flicker 50 ms after the last fire is too soon? no: 1 s later
  assert.equal(c.fire, 2);
  feed(c, { blink: false }, 2.1); feed(c, { blink: true }, 2.15);     // 100 ms after a fire: ignored
  assert.equal(c.fire, 2);
});

test("mouth wide open roars, with a cooldown; talking is fire, not a roar", () => {
  const c = createControls();
  feed(c, { landmarks: fakeFace({ mouth: 0.7 }) }, 1); assert.equal(c.roar, 1);
  feed(c, { landmarks: fakeFace({ mouth: 0 }) }, 1.5); feed(c, { landmarks: fakeFace({ mouth: 0.7 }) }, 2); assert.equal(c.roar, 1);
  feed(c, { landmarks: fakeFace({ mouth: 0 }) }, 5); feed(c, { talking: true }, 5.5); feed(c, { landmarks: fakeFace({ mouth: 0.7 }) }, 6);
  assert.equal(c.roar, 1); assert.equal(c.flame, true);
});

test("an expression held 1.5 s picks the form; a flicker doesn't; it fades back to jade", () => {
  const c = createControls();
  const ang = { expression: { name: "angry", conf: 80, stable: true } };
  feed(c, ang, 1); assert.equal(c.form, "neutral");                 // a flash of a face is not a choice
  feed(c, ang, 2); feed(c, ang, 2.6); assert.equal(c.form, "angry");
  assert.equal(c.seenForms.angry, true);
  feed(c, { expression: { name: "happy", conf: 80, stable: true } }, 3); assert.equal(c.form, "angry");   // flicker
  feed(c, { expression: { name: "happy", conf: 30, stable: true } }, 3.5); assert.equal(c.form, "angry");
  feed(c, {}, 7); assert.equal(c.form, "neutral");
});

test("no pulse read yet means no heartbeat: nothing invented", () => {
  const c = createControls();
  let beats = 0; for (let i = 0; i < 100; i++) beats += tick(c, 0.1);
  assert.equal(beats, 0); assert.equal(c.bpm, null);
  feed(c, { pulse: 60, pulseConf: 90 }, 1);
  beats = 0; for (let i = 0; i < 100; i++) beats += tick(c, 0.1);
  assert.ok(beats >= 9 && beats <= 11);
});

test("a long blink option: ordinary blinks don't fire, a held one does", () => {
  const c = createControls({ longBlink: true });
  feed(c, { blink: true }, 1); feed(c, { blink: false }, 1.15); assert.equal(c.fire, 0);
  feed(c, { blink: true }, 2); feed(c, { blink: true }, 2.4); assert.equal(c.fire, 0);
  feed(c, { blink: true }, 2.5); assert.equal(c.fire, 1);
  feed(c, { blink: true }, 2.7); assert.equal(c.fire, 1);
});

test("slow breathing turns on Zen Glide; a steady heart rhythm charges the shield", () => {
  const c = createControls();
  feed(c, { breathRate: 7, breathConf: 90 }, 1); assert.equal(c.zen, false);   // one reading is not a habit
  feed(c, { breathRate: 7, breathConf: 90 }, 10); assert.equal(c.zen, true);
  feed(c, { talking: true }, 11); assert.equal(c.zen, false);                     // talking breaks it
  feed(c, { breathRate: 14, breathConf: 90 }, 16); assert.equal(c.zen, false);
  feed(c, { hrv: { rmssd: 60, conf: 80 } }, 3);
  for (let i = 0; i < 90; i++) tick(c, 0.1);
  assert.equal(c.shieldCharge, 1);
});

test("the heart drum follows the pulse", () => {
  const c = createControls();
  feed(c, { pulse: 120, pulseConf: 90 }, 0);
  let beats = 0; for (let i = 0; i < 100; i++) beats += tick(c, 0.1);
  assert.equal(beats, 20);
});

test("a rising EDA proxy gathers the storm, a falling one clears it", () => {
  const c = createControls();
  for (let i = 0; i < 10; i++) feed(c, { eda: [{ v: i }] }, i);
  assert.ok(c.storm > 0.9);
  for (let i = 10; i < 40; i++) feed(c, { eda: [{ v: 20 - i * 0.5 }] }, i);
  assert.equal(c.storm, 0);
});
