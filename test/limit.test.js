import test from "node:test";
import assert from "node:assert/strict";
import { charLimit } from "../public/local.js";

test("charLimit is ok well below the limit", () => {
  assert.deepEqual(charLimit(0, 50000), { left: 50000, level: "ok" });
  assert.deepEqual(charLimit(44999, 50000), { left: 5001, level: "ok" });
});

test("charLimit warns from 90 percent and reports what is left", () => {
  assert.deepEqual(charLimit(45000, 50000), { left: 5000, level: "warn" });
  assert.deepEqual(charLimit(49999, 50000), { left: 1, level: "warn" });
});

test("charLimit says full at the limit and never goes negative", () => {
  assert.deepEqual(charLimit(50000, 50000), { left: 0, level: "full" });
  assert.deepEqual(charLimit(51000, 50000), { left: 0, level: "full" });
});
