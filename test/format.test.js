import test from "node:test";
import assert from "node:assert/strict";
import { splitFormat, splitLinks } from "../public/local.js";

const styled = (text) => splitFormat(text).filter((p) => p.style);

test("splitFormat leaves plain text alone", () => {
  assert.deepEqual(splitFormat("nothing special"), [{ text: "nothing special" }]);
  assert.deepEqual(splitFormat(""), [{ text: "" }]);
  assert.deepEqual(splitFormat(undefined), [{ text: "" }]);
});

test("splitFormat finds bold, italic and code", () => {
  assert.deepEqual(splitFormat("a **bold** b *it* c `x = 1` d"), [
    { text: "a " },
    { text: "bold", style: "bold" },
    { text: " b " },
    { text: "it", style: "italic" },
    { text: " c " },
    { text: "x = 1", style: "code" },
    { text: " d" },
  ]);
  assert.deepEqual(styled("**a** *b*"), [
    { text: "a", style: "bold" },
    { text: "b", style: "italic" },
  ]);
});

test("splitFormat ignores stars that touch spaces or are unmatched", () => {
  assert.deepEqual(styled("2 * 3 * 4"), []);
  assert.deepEqual(styled("a lone * star"), []);
  assert.deepEqual(styled("match *.js and *.txt files"), []);
  assert.deepEqual(styled("**unclosed bold"), []);
});

test("splitFormat does not format inside code and never spans lines", () => {
  assert.deepEqual(styled("`**not bold**`"), [{ text: "**not bold**", style: "code" }]);
  assert.deepEqual(styled("*first\nsecond*"), []);
});

test("splitFormat reassembles to the original minus the markers", () => {
  const out = splitFormat("x **y** z").map((p) => p.text).join("");
  assert.equal(out, "x y z");
});

test("trailing Markdown stars stay out of links", () => {
  const link = splitLinks("see **https://example.com/a**").find((p) => p.href);
  assert.equal(link.href, "https://example.com/a");
});
