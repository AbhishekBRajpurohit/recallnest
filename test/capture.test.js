import test from "node:test";
import assert from "node:assert/strict";
import { captureMeta } from "../public/local.js";

test("captureMeta defaults to the Inbox folder and no tags", () => {
  assert.deepEqual(captureMeta({}), { folder: "Inbox", tags: [] });
  assert.deepEqual(captureMeta(undefined), { folder: "Inbox", tags: [] });
  assert.deepEqual(captureMeta({ folder: "  ", tags: "" }), { folder: "Inbox", tags: [] });
});

test("captureMeta cleans the folder path", () => {
  assert.equal(captureMeta({ folder: " Reading / Web//Later " }).folder, "Reading/Web/Later");
  assert.equal(captureMeta({ folder: "x".repeat(500) }).folder.length, 200);
});

test("captureMeta accepts tags as text or array, lowercased and deduplicated", () => {
  assert.deepEqual(captureMeta({ tags: "Web, read-later, web ,," }).tags, ["web", "read-later"]);
  assert.deepEqual(captureMeta({ tags: ["A", " b ", "a"] }).tags, ["a", "b"]);
});

test("captureMeta enforces tag limits", () => {
  assert.equal(captureMeta({ tags: ["t".repeat(80)] }).tags[0].length, 40);
  const many = Array.from({ length: 40 }, (_, i) => "tag" + i);
  assert.equal(captureMeta({ tags: many }).tags.length, 20);
});
