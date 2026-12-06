import test from "node:test";
import assert from "node:assert/strict";
import { hasUnsavedChanges } from "../public/local.js";

const blank = { title: "", body: "", url: "", tags: "", folder: "", collection: "" };

test("an empty new note has nothing to lose", () => {
  assert.equal(hasUnsavedChanges(blank), false);
  assert.equal(hasUnsavedChanges({ ...blank, title: "   ", body: "\n\n" }), false);
  assert.equal(hasUnsavedChanges({}), false);
});

test("any typed content in a new note is unsaved", () => {
  for (const field of ["title", "body", "url", "tags", "folder", "collection"])
    assert.equal(hasUnsavedChanges({ ...blank, [field]: "x" }), true, field);
});

test("an untouched note being edited is not unsaved", () => {
  const original = {
    title: "Plan",
    body: "Do it",
    url: "https://a.org",
    tags: ["work", "idea"],
    folder: "Projects/X",
    collection: "Q1",
  };
  const same = { title: "Plan", body: "Do it", url: "https://a.org", tags: "work, idea", folder: "Projects/X", collection: "Q1" };
  assert.equal(hasUnsavedChanges(same, original), false);
});

test("formatting differences do not count as changes", () => {
  const original = { title: "Plan", body: "Do it", tags: ["work", "idea"], folder: "A/B" };
  const fields = { title: " Plan ", body: "Do it\n", tags: " IDEA ,Work", folder: " A / B ", url: "", collection: "" };
  // spacing, letter case and tag order are all ignored
  assert.equal(hasUnsavedChanges(fields, original), false);
});

test("a real edit to an existing note is unsaved", () => {
  const original = { title: "Plan", body: "Do it", tags: ["work"], folder: "", url: "", collection: "" };
  assert.equal(hasUnsavedChanges({ ...original, tags: "work", body: "Do it now" }, original), true);
  assert.equal(hasUnsavedChanges({ ...original, tags: "work, new" }, original), true);
  assert.equal(hasUnsavedChanges({ ...original, tags: "work", title: "Plans" }, original), true);
  assert.equal(hasUnsavedChanges({ ...original, tags: "" }, original), true);
});
