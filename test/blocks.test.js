import test from "node:test";
import assert from "node:assert/strict";
import { lineKind } from "../public/local.js";

test("lineKind recognises headings of level 1 to 3", () => {
  assert.deepEqual(lineKind("# Title"), { kind: "heading", level: 1, text: "Title" });
  assert.deepEqual(lineKind("### Small one"), { kind: "heading", level: 3, text: "Small one" });
  assert.equal(lineKind("#hashtag").kind, "text");
  assert.equal(lineKind("#### too deep").kind, "text");
  assert.equal(lineKind("# ").kind, "text");
});

test("lineKind recognises bullets with - or *", () => {
  assert.deepEqual(lineKind("- apples"), { kind: "bullet", text: "apples" });
  assert.deepEqual(lineKind("  * indented"), { kind: "bullet", text: "indented" });
  assert.equal(lineKind("- ").kind, "text"); // an empty bullet from a template
  assert.equal(lineKind("-dash").kind, "text");
});

test("lineKind recognises open and done tasks, including empty template ones", () => {
  assert.deepEqual(lineKind("- [ ] call mum"), { kind: "task", done: false, text: "call mum" });
  assert.deepEqual(lineKind("- [x] shipped"), { kind: "task", done: true, text: "shipped" });
  assert.deepEqual(lineKind("- [X] shouted"), { kind: "task", done: true, text: "shouted" });
  assert.deepEqual(lineKind("- [ ] "), { kind: "task", done: false, text: "" });
});

test("lineKind recognises quotes", () => {
  assert.deepEqual(lineKind("> wise words"), { kind: "quote", text: "wise words" });
  assert.deepEqual(lineKind(">tight"), { kind: "quote", text: "tight" });
});

test("lineKind keeps italic, bold and ordinary lines as text", () => {
  for (const line of ["*italic* start", "**bold** start", "2 * 3 = 6", "", "1. first"])
    assert.deepEqual(lineKind(line), { kind: "text", text: line });
  assert.deepEqual(lineKind(undefined), { kind: "text", text: "" });
});
