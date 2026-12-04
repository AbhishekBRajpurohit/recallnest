import test from "node:test";
import assert from "node:assert/strict";
import { splitLinks } from "../public/local.js";

const hrefs = (text) => splitLinks(text).filter((p) => p.href).map((p) => p.href);

test("splitLinks leaves plain text alone", () => {
  assert.deepEqual(splitLinks("no links here"), [{ text: "no links here" }]);
  assert.deepEqual(splitLinks(""), [{ text: "" }]);
  assert.deepEqual(splitLinks(undefined), [{ text: "" }]);
});

test("splitLinks finds http and https links and keeps the text around them", () => {
  assert.deepEqual(splitLinks("read https://example.com/a now"), [
    { text: "read " },
    { text: "https://example.com/a", href: "https://example.com/a" },
    { text: " now" },
  ]);
  assert.deepEqual(hrefs("a http://x.org b HTTPS://Y.ORG/p c"), [
    "http://x.org",
    "HTTPS://Y.ORG/p",
  ]);
});

test("splitLinks keeps sentence punctuation outside the link", () => {
  assert.deepEqual(hrefs("See https://example.com/a."), ["https://example.com/a"]);
  assert.deepEqual(hrefs("(https://example.com/a)"), ["https://example.com/a"]);
  assert.deepEqual(hrefs("https://example.com/a, then https://b.com!"), [
    "https://example.com/a",
    "https://b.com",
  ]);
});

test("splitLinks keeps balanced parentheses inside a link", () => {
  assert.deepEqual(hrefs("https://en.wikipedia.org/wiki/Foo_(bar) is good"), [
    "https://en.wikipedia.org/wiki/Foo_(bar)",
  ]);
});

test("splitLinks ignores non-web schemes and bare scheme text", () => {
  assert.deepEqual(hrefs("javascript:alert(1) ftp://x.org mailto:a@b.c"), []);
  assert.deepEqual(hrefs("just https:// alone"), []);
  assert.deepEqual(hrefs("odd https://. text"), []);
});

test("splitLinks reassembles to the original text", () => {
  const text = "a https://x.org/p?q=1&r=2. b (https://y.org/z) c";
  assert.equal(splitLinks(text).map((p) => p.text).join(""), text);
});
