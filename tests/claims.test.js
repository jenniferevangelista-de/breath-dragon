// Judges of an earlier project noted the test count differed between README and notes, which makes
// readers doubt every other claim. This test fails when a number in the docs drifts from the code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const dir = new URL(".", import.meta.url);
const count = readdirSync(dir).filter((f) => f.endsWith(".test.js"))
  .reduce((n, f) => n + (readFileSync(new URL(f, dir), "utf8").match(/^test\(/gm) || []).length, 0);

test("every test count written in the docs matches the tests that exist", () => {
  for (const doc of ["../README.md", "../docs/DEV_POST.md"]) {
    const text = readFileSync(new URL(doc, dir), "utf8");
    for (const m of text.matchAll(/(\d+) (?:automated )?tests\b/g)) assert.equal(Number(m[1]), count, `${doc} says "${m[0]}", there are ${count}`);
  }
});
