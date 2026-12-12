import { test } from "node:test";
import assert from "node:assert/strict";
import { T, SIGNALS } from "../src/i18n.js";

test("Portuguese and English have the same texts", () => {
  assert.deepEqual(Object.keys(T.pt).sort(), Object.keys(T.en).sort());
  for (const k of SIGNALS) { assert.ok(T.pt.sig[k]); assert.ok(T.en.sig[k]); }
});
