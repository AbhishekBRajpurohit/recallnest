import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { start } from "./health.test.js";

const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);

test("health reports the running version from package.json", async (t) => {
  const base = await start(t);
  const body = await (await fetch(base + "/api/health")).json();
  assert.equal(body.ok, true);
  assert.equal(body.version, pkg.version);
  assert.match(body.version, /^\d+\.\d+\.\d+$/);
});

test("the page has a footer slot for the version", async (t) => {
  const base = await start(t);
  const html = await (await fetch(base + "/")).text();
  assert.match(html, /id="app-version"/);
});
