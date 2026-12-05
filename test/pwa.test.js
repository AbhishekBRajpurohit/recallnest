import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { start } from "./health.test.js";

const manifest = JSON.parse(
  readFileSync(new URL("../public/manifest.webmanifest", import.meta.url)),
);

test("web manifest describes an installable standalone app", () => {
  assert.equal(manifest.name, "Second Brain");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.display, "standalone");
  const sizes = manifest.icons.map((i) => i.sizes);
  assert.ok(sizes.includes("192x192") && sizes.includes("512x512"));
});

test("manifest and icons are served with the right types and cached offline", async (t) => {
  const base = await start(t);
  const res = await fetch(base + "/manifest.webmanifest");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /application\/manifest\+json/);
  const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.ok(sw.includes('"/manifest.webmanifest"'));
  for (const icon of manifest.icons) {
    const png = await fetch(base + icon.src);
    assert.equal(png.status, 200);
    assert.equal(png.headers.get("content-type"), "image/png");
    const bytes = new Uint8Array(await png.arrayBuffer());
    assert.deepEqual([...bytes.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.ok(sw.includes(`"${icon.src}"`), `${icon.src} missing from service worker cache`);
  }
});

test("the page links the manifest and theme color", async (t) => {
  const base = await start(t);
  const html = await (await fetch(base + "/")).text();
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
  assert.match(html, /name="theme-color"/);
});
