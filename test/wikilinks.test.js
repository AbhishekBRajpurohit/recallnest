import test from "node:test";
import assert from "node:assert/strict";
import { splitWikiLinks } from "../public/local.js";

const wikis = (text) => splitWikiLinks(text).filter((p) => p.wiki);

test("splitWikiLinks leaves ordinary text alone", () => {
  assert.deepEqual(splitWikiLinks("no links"), [{ text: "no links" }]);
  assert.deepEqual(splitWikiLinks(""), [{ text: "" }]);
  assert.deepEqual(splitWikiLinks(undefined), [{ text: "" }]);
  assert.deepEqual(wikis("[single] bracket and [[]] empty and [[   ]] blank"), []);
});

test("splitWikiLinks finds [[Title]] and keeps the text around it", () => {
  assert.deepEqual(splitWikiLinks("see [[Project Plan]] today"), [
    { text: "see " },
    { wiki: "Project Plan", text: "Project Plan" },
    { text: " today" },
  ]);
  assert.deepEqual(wikis("[[A]] and [[B C]]").map((p) => p.wiki), ["A", "B C"]);
});

test("splitWikiLinks supports a different shown text after a pipe", () => {
  assert.deepEqual(wikis("[[Project Plan|the plan]]"), [
    { wiki: "Project Plan", text: "the plan" },
  ]);
  assert.deepEqual(wikis("[[Project Plan| ]]"), [{ wiki: "Project Plan", text: "Project Plan" }]);
});

test("splitWikiLinks trims titles and never spans lines", () => {
  assert.deepEqual(wikis("[[  Spaced out  ]]").map((p) => p.wiki), ["Spaced out"]);
  assert.deepEqual(wikis("[[first\nsecond]]"), []);
});

test("splitWikiLinks pieces rebuild the original text", () => {
  const text = "x [[A|a]] y [[B]] z";
  assert.equal(
    splitWikiLinks(text)
      .map((p) => (p.wiki ? `[[${p.wiki}]]` : p.text))
      .join(""),
    "x [[A]] y [[B]] z",
  );
});
