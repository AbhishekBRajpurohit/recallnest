import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const publicDir = fileURLToPath(new URL("../public/", import.meta.url));
const sw = readFileSync(join(publicDir, "sw.js"), "utf8");
const assets = [...sw.match(/const ASSETS = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map(
  (m) => m[1],
);
const onDisk = (urlPath) =>
  join(publicDir, urlPath === "/" ? "index.html" : urlPath.slice(1));

test("every file the service worker caches exists", () => {
  assert.ok(assets.length > 5);
  for (const a of assets) assert.ok(existsSync(onDisk(a)), `${a} is cached but missing`);
});

test("index.html only references files that exist and are cached offline", () => {
  const html = readFileSync(join(publicDir, "index.html"), "utf8");
  const refs = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 3);
  for (const ref of refs) {
    assert.ok(existsSync(onDisk(ref)), `${ref} referenced but missing`);
    assert.ok(assets.includes(ref), `${ref} is not in the service worker cache`);
  }
});

test("every module imported by a cached script exists and is cached too", () => {
  const importPattern = /(?:from\s+|import\()\s*["'](\.{1,2}\/[^"']+)["']/g;
  for (const asset of assets.filter((a) => a.endsWith(".js"))) {
    const code = readFileSync(onDisk(asset), "utf8");
    for (const [, spec] of code.matchAll(importPattern)) {
      const target = normalize(join(dirname(onDisk(asset)), spec));
      assert.ok(existsSync(target), `${asset} imports missing ${spec}`);
      const urlPath = "/" + target.slice(publicDir.length).replaceAll("\\", "/");
      assert.ok(assets.includes(urlPath), `${asset} imports ${spec}, which is not cached offline`);
    }
  }
});
