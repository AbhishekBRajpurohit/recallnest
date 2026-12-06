const statusEl = document.querySelector("#status");

function readOrigin() {
  const u = new URL(document.querySelector("#url").value);
  if (!["http:", "https:"].includes(u.protocol)) throw Error("Use HTTP or HTTPS");
  return u.origin;
}

chrome.storage.local.get(["appUrl", "folder", "tags"]).then((x) => {
  document.querySelector("#url").value = x.appUrl || "http://localhost:3000";
  document.querySelector("#folder").value = x.folder || "";
  document.querySelector("#tags").value = x.tags || "";
});

document.querySelector("#save").onclick = async () => {
  try {
    await chrome.storage.local.set({
      appUrl: readOrigin(),
      folder: document.querySelector("#folder").value.trim(),
      tags: document.querySelector("#tags").value.trim(),
    });
    statusEl.textContent = "Saved";
  } catch (e) {
    statusEl.textContent = e.message;
  }
};

document.querySelector("#test").onclick = async () => {
  let origin;
  try {
    origin = readOrigin();
  } catch (e) {
    statusEl.textContent = e.message;
    return;
  }
  statusEl.textContent = "Testing…";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    // no-cors: we only need to know the server answered, not read the reply.
    await fetch(origin + "/api/health", {
      mode: "no-cors",
      cache: "no-store",
      signal: controller.signal,
    });
    statusEl.textContent = "Connected — the app is reachable at " + origin;
  } catch (e) {
    statusEl.textContent =
      e.name === "AbortError"
        ? "Timed out. Is the app running (npm start)?"
        : "Cannot reach " + origin + ". Run npm start and check the address.";
  } finally {
    clearTimeout(timer);
  }
};
