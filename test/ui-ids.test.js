import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Catches the "lost a line while pasting" class of bug: code that looks up
// $("#some-id") but nothing ever creates an element with that id.
const publicDir = fileURLToPath(new URL("../public/", import.meta.url));
const source = readdirSync(publicDir)
  .filter((f) => /\.(js|html)$/.test(f))
  .map((f) => readFileSync(join(publicDir, f), "utf8"))
  .join("\n");

test("every element id the UI looks up with $('#id') is created somewhere", () => {
  const used = new Set([...source.matchAll(/\$\("#([\w-]+)"\)/g)].map((m) => m[1]));
  const defined = new Set([
    ...[...source.matchAll(/\bid=\\?["']([\w-]+)\\?["']/g)].map((m) => m[1]),
    ...[...source.matchAll(/\.id\s*=\s*["']([\w-]+)["']/g)].map((m) => m[1]),
  ]);
  assert.ok(used.size > 20, "the scan found the UI lookups");
  assert.deepEqual([...used].filter((id) => !defined.has(id)).sort(), []);
});

test("the note count and filter banner are wired up", () => {
  assert.match(source, /noteCount\.textContent\s*=/);
  assert.match(source, /clearFiltersButton\.id\s*=\s*"clear-filters"/);
});
