import test from "node:test";
import assert from "node:assert/strict";
import { renameTag } from "../public/local.js";

test("renameTag swaps the tag and keeps the others in order", () => {
  assert.deepEqual(renameTag(["work", "idea", "later"], "idea", "thought"), [
    "work",
    "thought",
    "later",
  ]);
});

test("renameTag ignores case, spaces and a leading #", () => {
  assert.deepEqual(renameTag(["Work", " IDEA "], "#idea", "Thought"), ["work", "thought"]);
});

test("renameTag onto an existing tag merges without duplicates", () => {
  assert.deepEqual(renameTag(["a", "b", "c"], "a", "c"), ["c", "b"]);
  assert.deepEqual(renameTag(["a", "b"], "b", "a"), ["a"]);
});

test("renameTag leaves lists without the tag alone and tolerates missing lists", () => {
  assert.deepEqual(renameTag(["x", "y"], "z", "w"), ["x", "y"]);
  assert.deepEqual(renameTag(undefined, "a", "b"), []);
  assert.deepEqual(renameTag([], "a", "b"), []);
});

test("renameTag to an empty name drops the tag", () => {
  assert.deepEqual(renameTag(["a", "b"], "a", ""), ["b"]);
});
