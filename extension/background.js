const DEFAULT_TITLE = "Capture to Second Brain";
const MENU_PAGE = "capture-page-to-second-brain";
const MENU_LINK = "capture-link-to-second-brain";

async function showBadge(text, color, title) {
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  await chrome.action.setTitle({ title });
}

async function clearBadge() {
  await chrome.action.setBadgeText({ text: "" });
  await chrome.action.setTitle({ title: DEFAULT_TITLE });
}

// Open the app with the captured note in the URL fragment (never sent over
// the network), then flash a check mark.
async function sendToApp(result) {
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
}

// Clear any old badge, run the task, and show a red ! with the reason on error.
async function run(task) {
  try {
    await clearBadge(); // forget any error from an earlier attempt
    await task();
  } catch (e) {
    await showBadge("!", "#b3261e", e.message + " — check extension options");
  }
}

// The toolbar icon, the keyboard shortcut and the page menu all land here.
function capture(tab) {
  return run(async () => {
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
    await sendToApp(result);
  });
}

// Save just the link that was right-clicked, without opening the page.
function captureLink(info) {
  return run(async () => {
    if (!/^https?:\/\//.test(info.linkUrl || ""))
      throw Error("That link is not a web address");
    const label = (info.linkText || info.selectionText || "").trim();
    await sendToApp({
      title: (label || info.linkUrl).slice(0, 200),
      url: info.linkUrl,
      body: "Saved link: " + info.linkUrl,
    });
  });
}

chrome.action.onClicked.addListener(capture);

chrome.runtime.onInstalled.addListener(() => {
  // removeAll first so a reload or update never leaves a duplicate entry.
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_PAGE,
      title: "Save to Second Brain",
      contexts: ["page", "selection"],
    });
    chrome.contextMenus.create({
      id: MENU_LINK,
      title: "Save link to Second Brain",
      contexts: ["link"],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_PAGE) return capture(tab);
  if (info.menuItemId === MENU_LINK) return captureLink(info);
});
