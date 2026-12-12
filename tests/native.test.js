// The Android app turns each Presage payload into JSON (android/.../MetricsJson.kt). This fixture is that
// exact JSON, written by the Kotlin unit test; the game must read every signal from it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { toFrame } from "../src/signals.js";
import { pose } from "../src/face.js";

const m = JSON.parse(readFileSync(new URL("./fixtures/android-metrics.json", import.meta.url), "utf8"));

test("the Android payload gives the game every signal", () => {
  const f = toFrame(m);
  assert.equal(f.breathRate, 7.5);
  assert.equal(f.breathTrace.length, 2);
  assert.equal(f.pulse, 72);
  assert.equal(f.pulseWave.length, 1);
  assert.equal(f.hrv.rmssd, 48);
  assert.equal(f.blink, true);
  assert.equal(f.talking, false);
  assert.equal(f.expression.name, "happy");
  assert.equal(f.landmarks.length, 478);
  assert.equal(f.eda.length, 2);
  assert.ok(pose(f.landmarks));
});
