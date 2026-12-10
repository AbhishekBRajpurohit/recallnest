import test from "node:test";
import assert from "node:assert/strict";
import { findBacklinks } from "../public/local.js";

test("findBacklinks matches wiki links case-insensitively and with aliases", () => {
  const notes = [
    { id: "target", title: "Deadlock", body: "Self link [[Deadlock]]", deleted: 0 },
    { id: "a", title: "OS Notes", body: "See [[ deadlock ]] for conditions.", deleted: 0 },
    { id: "b", title: "Banker Algorithm", body: "Prevents [[DEADLOCK|deadlocks]] safely.", deleted: 0 },
    { id: "c", title: "Unrelated", body: "No links here.", deleted: 0 },
  ];

  assert.deepEqual(
    findBacklinks(notes, "Deadlock", "target").map((n) => n.id),
    ["b", "a"],
  );
});

test("findBacklinks excludes deleted notes, ignores URLs, and handles blank titles", () => {
  const notes = [
    { id: "1", title: "Deleted Linker", body: "[[Target]]", deleted: 1 },
    { id: "2", title: "URL Only", body: "Visit https://example.com/[[Target]] today.", deleted: 0 },
    { id: "3", title: "Valid Linker", body: "Links to [[Target]] and [[Target]].", deleted: 0 },
  ];

  assert.deepEqual(
    findBacklinks(notes, "Target").map((n) => n.id),
    ["3"],
  );
  assert.deepEqual(findBacklinks(notes, "   "), []);
  assert.deepEqual(findBacklinks([], "Target"), []);
});
