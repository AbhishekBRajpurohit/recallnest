import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { start } from "./health.test.js";

function get(url, headers = {}) {
  return new Promise((resolve, reject) => {
    http
      .get(url, { headers }, (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve({ res, body: Buffer.concat(chunks) }));
      })
      .on("error", reject);
  });
}

test("text assets are gzipped for clients that accept it", async (t) => {
  const base = await start(t);
  const { res, body } = await get(base + "/app.js", { "accept-encoding": "gzip" });
  const original = readFileSync(new URL("../public/app.js", import.meta.url));
  assert.equal(res.headers["content-encoding"], "gzip");
  assert.equal(res.headers.vary, "Accept-Encoding");
  assert.equal(Number(res.headers["content-length"]), body.length);
  assert.ok(body.length < original.length / 2, "should be much smaller");
  assert.deepEqual(gunzipSync(body), original);
});

test("clients without gzip get the plain file", async (t) => {
  const base = await start(t);
  const { res, body } = await get(base + "/app.js", { "accept-encoding": "identity" });
  assert.equal(res.headers["content-encoding"], undefined);
  assert.deepEqual(body, readFileSync(new URL("../public/app.js", import.meta.url)));
});

test("images are never gzipped and ETag still works with gzip", async (t) => {
  const base = await start(t);
  const png = await get(base + "/icons/icon-192.png", { "accept-encoding": "gzip" });
  assert.equal(png.res.headers["content-encoding"], undefined);
  assert.equal(png.res.headers["content-type"], "image/png");
  const first = await get(base + "/style.css", { "accept-encoding": "gzip" });
  const second = await get(base + "/style.css", {
    "accept-encoding": "gzip",
    "if-none-match": first.res.headers.etag,
  });
  assert.equal(second.res.statusCode, 304);
});
