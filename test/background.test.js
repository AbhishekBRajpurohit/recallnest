import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Run the real background.js against a tiny fake of the Chrome extension API.
function loadExtension(storage = {}) {
  const seen = { tabs: [], badges: [], menus: [], scripts: 0 };
  const listeners = {};
  const chrome = {
    action: {
      onClicked: { addListener: (f) => (listeners.action = f) },
      setBadgeText: async ({ text }) => seen.badges.push(text),
      setBadgeBackgroundColor: async () => {},
      setTitle: async () => {},
    },
    runtime: { onInstalled: { addListener: (f) => (listeners.installed = f) } },
    contextMenus: {
      removeAll: (done) => done(),
      create: (item) => seen.menus.push(item),
      onClicked: { addListener: (f) => (listeners.menu = f) },
    },
    scripting: {
      executeScript: async () => {
        seen.scripts++;
        return [{ result: { title: "Page", url: "https://example.com/p", body: "Body" } }];
      },
    },
    storage: { local: { get: async () => storage } },
    tabs: { create: async ({ url }) => seen.tabs.push(url) },
  };
  const code = readFileSync(new URL("../extension/background.js", import.meta.url), "utf8");
  vm.runInNewContext(code, { chrome, URL, JSON, encodeURIComponent, setTimeout: () => 0 });
  return { seen, listeners };
}

const payload = (url) =>
  JSON.parse(decodeURIComponent(new URL(url).hash.slice("#capture=".length)));

test("toolbar click captures the page and opens the app with folder and tags", async () => {
  const { seen, listeners } = loadExtension({ folder: "Reading", tags: "web, later" });
  await listeners.action({ id: 7, url: "https://example.com/p" });
  assert.equal(seen.scripts, 1);
  assert.equal(seen.tabs.length, 1);
  assert.match(seen.tabs[0], /^http:\/\/localhost:3000\/#capture=/);
  assert.deepEqual(payload(seen.tabs[0]), {
    title: "Page",
    url: "https://example.com/p",
    body: "Body",
    folder: "Reading",
    tags: "web, later",
  });
  assert.equal(seen.badges.at(-1), "✓");
});

test("pages that cannot be captured show a ! and open nothing", async () => {
  const { seen, listeners } = loadExtension();
  await listeners.action({ id: 1, url: "chrome://settings" });
  assert.equal(seen.tabs.length, 0);
  assert.equal(seen.scripts, 0);
  assert.equal(seen.badges.at(-1), "!");
});

test("the context menu has a page entry and a link entry", () => {
  const { seen, listeners } = loadExtension();
  listeners.installed();
  assert.deepEqual(
    // JSON round trip: arrays made inside the vm sandbox have another prototype.
    JSON.parse(JSON.stringify(seen.menus.map((m) => [m.title, m.contexts]))),
    [
      ["Save to Second Brain", ["page", "selection"]],
      ["Save link to Second Brain", ["link"]],
    ],
  );
});

test("saving a link sends only the link, using its text as the title", async () => {
  const { seen, listeners } = loadExtension({ appUrl: "http://localhost:4000" });
  await listeners.menu(
    { menuItemId: "capture-link-to-second-brain", linkUrl: "https://a.org/x?y=1", linkText: "Cool read" },
    { id: 3, url: "https://news.example/home" },
  );
  assert.equal(seen.scripts, 0, "the page itself is not read");
  assert.match(seen.tabs[0], /^http:\/\/localhost:4000\/#capture=/);
  assert.deepEqual(payload(seen.tabs[0]), {
    title: "Cool read",
    url: "https://a.org/x?y=1",
    body: "Saved link: https://a.org/x?y=1",
    folder: "",
    tags: "",
  });
});

test("non-web links are refused", async () => {
  const { seen, listeners } = loadExtension();
  await listeners.menu(
    { menuItemId: "capture-link-to-second-brain", linkUrl: "javascript:alert(1)" },
    { id: 3, url: "https://news.example/home" },
  );
  assert.equal(seen.tabs.length, 0);
  assert.equal(seen.badges.at(-1), "!");
});
