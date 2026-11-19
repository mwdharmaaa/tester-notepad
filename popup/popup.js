// Popup script - Forwarder to unified in-page drawer
document.addEventListener("DOMContentLoaded", async () => {
  try {
    let tab = null;
    try {
      const [lastFocused] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      if (lastFocused?.id && !lastFocused.url?.startsWith("chrome-extension://")) {
        tab = lastFocused;
      }
    } catch (_) {}

    if (!tab) {
      try {
        const [cur] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (cur?.id && !cur.url?.startsWith("chrome-extension://")) {
          tab = cur;
        }
      } catch (_) {}
    }

    if (tab?.id) {
      try {
        await chrome.tabs.sendMessage(tab.id, { action: "OPEN_DRAWER" });
        window.close();
        return;
      } catch (_) {}
    }

    // Dynamic injection via background worker
    await chrome.runtime.sendMessage({ action: "OPEN_DRAWER", tabId: tab?.id, url: tab?.url });
    window.close();
  } catch (_) {
    window.close();
  }
});
