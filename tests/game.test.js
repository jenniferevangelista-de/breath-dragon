import { test } from "node:test";
import assert from "node:assert/strict";
import { createControls, feed } from "../src/controls.js";
import { createGame, step } from "../src/game.js";
import { fakeFace } from "../src/face.js";

const run = (g, c, seconds, each) => { for (let t = 0; t < seconds; t += 1 / 60) { each?.(t); step(g, c, 1 / 60); } return g; };

test("a blink becomes a fireball that kills a wisp in front", () => {
  const g = createGame(), c = createControls();
  g.enemies.push({ x: 700, y: g.dragon.y, vx: 0, phase: 0, big: false, hp: 1 });
  feed(c, { blink: true }, 0.1);
  run(g, c, 0.6);
  assert.equal(g.stats.fireballs, 1); assert.equal(g.stats.kills, 1); assert.ok(g.score >= 100);
});

test("a roar clears every enemy nearby", () => {
  const g = createGame(), c = createControls();
  for (let i = 0; i < 4; i++) g.enemies.push({ x: 500 + i * 60, y: g.dragon.y, vx: 0, phase: 0, big: false, hp: 1 });
  feed(c, { landmarks: fakeFace({ mouth: 0.8 }) }, 0.1);
  step(g, c, 1 / 60);
  assert.equal(g.stats.kills, 4); assert.equal(g.stats.roars, 1);
});

test("talking breathes a flame that burns what is close in front", () => {
  const g = createGame(), c = createControls();
  g.enemies.push({ x: g.dragon.x + 150, y: g.dragon.y, vx: 0, phase: 0, big: true, hp: 5 });
  feed(c, { talking: true }, 0);
  run(g, c, 1.6);
  assert.equal(g.stats.kills, 1); assert.ok(g.stats.flameS > 1.5);
});

test("happy doubles points; the ghost form passes through enemies", () => {
  const g = createGame(), c = createControls({ formHold: 0 });
  feed(c, { expression: { name: "happy", conf: 90, stable: true } }, 0);
  g.enemies.push({ x: 700, y: g.dragon.y, vx: 0, phase: 0, big: false, hp: 1 });
  feed(c, { blink: true }, 0.1); run(g, c, 0.6);
  assert.equal(g.score, 200);
  const h = createGame(), k = createControls({ formHold: 0 });
  feed(k, { expression: { name: "fear", conf: 90, stable: true } }, 0);
  h.enemies.push({ x: h.dragon.x, y: h.dragon.y, vx: 0, phase: 0, big: false, hp: 1 });
  run(h, k, 0.2);
  assert.equal(h.dragon.hp, 3);
});

test("the shield takes one hit for you", () => {
  const g = createGame(), c = createControls({ formHold: 0 });
  c.shieldCharge = 1; step(g, c, 1 / 60);
  assert.equal(g.dragon.shield, true);
  g.enemies.push({ x: g.dragon.x, y: g.dragon.y, vx: 0, phase: 0, big: false, hp: 1 });
  step(g, c, 1 / 60);
  assert.equal(g.dragon.hp, 3); assert.equal(g.dragon.shield, false);
});

test("three hits and the flight ends", () => {
  const g = createGame(), c = createControls();
  for (let i = 0; i < 3; i++) { g.dragon.inv = 0; g.enemies.push({ x: g.dragon.x, y: g.dragon.y, vx: 0, phase: 0, big: false, hp: 1 }); step(g, c, 1 / 60); }
  assert.equal(g.over, true);
});

test("zen mode has no enemies, only lanterns, and slow breathing doubles them", () => {
  const g = createGame({ mode: "zen" }), c = createControls();
  run(g, c, 30, (t) => feed(c, { breathTrace: [{ v: Math.sin(t) }], ...(Math.round(t * 60) % 300 === 0 ? { breathRate: 6, breathConf: 90 } : {}) }, t));
  assert.equal(g.enemies.length + g.stats.kills, 0);
  assert.ok(g.stats.zenS > 15);
});

test("a zen session ends after two minutes with a summary", () => {
  const g = createGame({ mode: "zen" }), c = createControls();
  run(g, c, 125, (t) => feed(c, { breathTrace: [{ v: Math.sin(t) }] }, t));
  assert.equal(g.over, true);
});

test("with a camera, nothing attacks until the breath that steers is read", () => {
  const g = createGame({ waitForSignal: true }), c = createControls();
  run(g, c, 20, () => {});
  assert.equal(g.enemies.length, 0); assert.equal(g.dragon.hp, 3);
  feed(c, { blink: false, talking: true }, 20);   // blinks and speech alone cannot steer
  run(g, c, 20, () => {});
  assert.equal(g.enemies.length, 0); assert.equal(g.dragon.hp, 3);
  feed(c, { breathTrace: [{ v: 0.2 }] }, 40);
  run(g, c, 20, () => {});
  assert.ok(g.enemies.length + g.stats.kills > 0);
});

test("the storm only throws lightning while it is gathering", () => {
  const calm = createGame(), c1 = createControls();
  run(calm, c1, 20);
  const stormy = createGame(), c2 = createControls(); c2.storm = 0.9;
  let bolts = 0; run(stormy, c2, 20, () => { bolts = Math.max(bolts, stormy.bolts.length); });
  assert.equal(calm.bolts.length, 0); assert.ok(bolts > 0);
});
