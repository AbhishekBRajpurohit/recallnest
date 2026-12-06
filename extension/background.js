const DEFAULT_TITLE = "Capture to Second Brain";
const MENU_ID = "capture-to-second-brain";

async function showBadge(text, color, title) {
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  await chrome.action.setTitle({ title });
}

async function clearBadge() {
  await chrome.action.setBadgeText({ text: "" });
  await chrome.action.setTitle({ title: DEFAULT_TITLE });
}

// One capture path for the toolbar icon, the keyboard shortcut and the
// right-click menu.
async function capture(tab) {
  try {
    await clearBadge(); // forget any error from an earlier attempt
    if (!/^https?:\/\//.test(tab?.url || ""))
      throw Error("Open a normal webpage first");
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({
        title: document.title.slice(0, 200),
        url: location.href,
        body: (getSelection().toString() || document.body.innerText).slice(
          0,
          12000,
        ),
      }),
    });
    const { appUrl = "http://localhost:3000", folder = "", tags = "" } =
      await chrome.storage.local.get(["appUrl", "folder", "tags"]);
    const target = new URL(appUrl);
    if (!["http:", "https:"].includes(target.protocol))
      throw Error("Set a valid app URL in extension options");
    target.pathname = "/";
    target.hash =
      "capture=" +
      encodeURIComponent(JSON.stringify({ ...result, folder, tags }));
    await chrome.tabs.create({ url: target.href });
    await showBadge("✓", "#1f6f5a", "Sent to Second Brain");
    setTimeout(() => clearBadge().catch(() => {}), 3000);
  } catch (e) {
    await showBadge("!", "#b3261e", e.message + " — check extension options");
  }
}

chrome.action.onClicked.addListener(capture);

chrome.runtime.onInstalled.addListener(() => {
  // removeAll first so a reload or update never leaves a duplicate entry.
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: "Save to Second Brain",
      contexts: ["page", "selection"],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_ID) capture(tab);
});
