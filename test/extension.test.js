import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const dir = fileURLToPath(new URL("../extension/", import.meta.url));
const read = (f) => readFileSync(join(dir, f));
const manifest = JSON.parse(read("manifest.json"));

test("manifest is a valid Manifest V3 file with least-privilege permissions", () => {
  assert.equal(manifest.manifest_version, 3);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.deepEqual([...manifest.permissions].sort(), [
    "activeTab",
    "contextMenus",
    "scripting",
    "storage",
  ]);
  assert.equal(manifest.host_permissions, undefined, "no all-sites access");
});

test("every file the manifest references exists", () => {
  const files = [
    manifest.background.service_worker,
    manifest.options_page,
    ...Object.values(manifest.icons),
    ...Object.values(manifest.action.default_icon),
  ];
  for (const f of files) assert.ok(existsSync(join(dir, f)), `${f} missing`);
});

test("icons are real PNG files in the sizes Chrome uses", () => {
  assert.deepEqual(Object.keys(manifest.icons).sort(), ["128", "16", "32", "48"]);
  for (const f of Object.values(manifest.icons)) {
    const head = read(f).subarray(0, 8);
    assert.deepEqual([...head], [137, 80, 78, 71, 13, 10, 26, 10], `${f} not PNG`);
  }
});

test("keyboard shortcut triggers the toolbar action", () => {
  const cmd = manifest.commands?._execute_action;
  assert.ok(cmd, "_execute_action command missing");
  assert.ok(cmd.suggested_key.default);
});

test("extension scripts parse without syntax errors", () => {
  for (const f of ["background.js", "options.js"])
    assert.doesNotThrow(() => new vm.Script(read(f).toString(), { filename: f }));
});

test("background script only sends http(s) pages and clears stale badges", () => {
  const code = read("background.js").toString();
  assert.match(code, /\^https\?/);
  assert.match(code, /clearBadge/);
});

test("options page offers a connection test that checks the health endpoint", () => {
  assert.match(read("options.html").toString(), /id="test"/);
  const code = read("options.js").toString();
  assert.match(code, /\/api\/health/);
  assert.match(code, /no-cors/);
  assert.match(code, /AbortController/);
});

test("right-click menu and toolbar share one capture path", () => {
  const code = read("background.js").toString();
  assert.match(code, /contextMenus\.create/);
  assert.match(code, /contextMenus\.onClicked/);
  assert.match(code, /action\.onClicked\.addListener\(capture\)/);
});

test("options let you choose a default folder and tags that captures carry", () => {
  const html = read("options.html").toString();
  assert.match(html, /id="folder"/);
  assert.match(html, /id="tags"/);
  const options = read("options.js").toString();
  assert.match(options, /folder:/);
  assert.match(options, /tags:/);
  const background = read("background.js").toString();
  assert.match(background, /\["appUrl", "folder", "tags"\]/);
  assert.match(background, /\.\.\.result, folder, tags/);
});

test("right-clicking a link offers to save just that link", () => {
  const code = read("background.js").toString();
  assert.match(code, /contexts: \["link"\]/);
  assert.match(code, /info\.linkUrl/);
  assert.match(code, /captureLink\(info\)/);
  assert.match(code, /That link is not a web address/);
});
