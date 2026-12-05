import test from "node:test";
import assert from "node:assert/strict";
import { start } from "./health.test.js";

test("static files carry an ETag and answer 304 when unchanged", async (t) => {
  const base = await start(t);
  const first = await fetch(base + "/app.js");
  const etag = first.headers.get("etag");
  assert.equal(first.status, 200);
  assert.match(etag, /^W\/"[\w-]+"$/);
  assert.equal(first.headers.get("cache-control"), "no-cache");
  await first.arrayBuffer();

  const again = await fetch(base + "/app.js", { headers: { "if-none-match": etag } });
  assert.equal(again.status, 304);
  assert.equal((await again.text()).length, 0);
  assert.equal(again.headers.get("etag"), etag);
});

test("a stale or different ETag still returns the full file", async (t) => {
  const base = await start(t);
  const stale = await fetch(base + "/app.js", { headers: { "if-none-match": 'W/"stale"' } });
  assert.equal(stale.status, 200);
  assert.ok((await stale.text()).length > 1000);
  const other = await fetch(base + "/style.css");
  assert.notEqual(other.headers.get("etag"), stale.headers.get("etag"));
  assert.equal(other.status, 200);
});
