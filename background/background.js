// Tester Notepad - Background Service Worker
// Manages initial data seeding, commands, and tab messaging

const DEFAULT_SERVERS = [
  {
    id: "srv_1",
    name: "Staging API",
    code: "https://staging-api.tester.local:8443"
  }
];

const DEFAULT_ACCOUNTS = [
  {
    id: "acc_1",
    name: "Admin Staging",
    email: "admin@tester.local",
    password: "AdminPass2026!"
  },
  {
    id: "acc_2",
    name: "User Testmail",
    email: "user@testmail.com",
    password: "UserPass@1234"
  },
  {
    id: "acc_3",
    name: "QA Staging",
    email: "qa@staging.test",
    password: "QAPassword99!"
  }
];

const DEFAULT_NOTES = `=== WEB TESTER SCRATCHPAD ===
• Staging: https://staging.testapp.local
• Mock OTP: 738291
• Test Card: 4242 4242 4242 4242 (04/28, CVV: 123)
• Dummy NIK: 3171010101900001
• Notes: Check checkout flow with discount code TEST50
`;

const DEFAULT_SETTINGS = {
  floatingIconEnabled: true,
  theme: "dark",
  keepOpenOnCopy: true,
  autofillNotification: true
};

chrome.runtime.onInstalled.addListener(async (details) => {
  console.log("[Tester Notepad] Extension installed/updated:", details.reason);
  const data = await chrome.storage.local.get(["accounts", "scratchpad", "settings", "serverCodes"]);

  // Seed Server Codes (Always Top Tier)
  if (!data.serverCodes || !Array.isArray(data.serverCodes) || data.serverCodes.length === 0) {
    await chrome.storage.local.set({ serverCodes: DEFAULT_SERVERS });
  }

  // Seed Accounts
  if (!data.accounts || !Array.isArray(data.accounts) || data.accounts.length === 0) {
    await chrome.storage.local.set({ accounts: DEFAULT_ACCOUNTS });
  } else {
    const cleaned = data.accounts.map((a) => ({
      id: a.id,
      name: a.name || "",
      email: a.email || a.label || "",
      password: a.password || ""
    }));
    await chrome.storage.local.set({ accounts: cleaned });
  }

  // Seed Notes & Settings
  if (typeof data.scratchpad !== "string") {
    await chrome.storage.local.set({ scratchpad: DEFAULT_NOTES });
  }
  if (!data.settings) {
    await chrome.storage.local.set({ settings: DEFAULT_SETTINGS });
  }
});

/**
 * Helper to resolve the active browser tab across all contexts
 */
async function resolveActiveTab(tab) {
  if (tab?.id) return tab;
  try {
    const [lastFocused] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (lastFocused?.id && !lastFocused.url?.startsWith("chrome-extension://")) {
      return lastFocused;
    }
  } catch (_) {}
  try {
    const [cur] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (cur?.id && !cur.url?.startsWith("chrome-extension://")) {
      return cur;
    }
  } catch (_) {}
  try {
    const all = await chrome.tabs.query({ active: true });
    const found = all.find(
      (t) =>
        t.id &&
        t.url &&
        !t.url.startsWith("chrome://") &&
        !t.url.startsWith("edge://") &&
        !t.url.startsWith("about:") &&
        !t.url.startsWith("chrome-extension://")
    );
    if (found) return found;
    return all.find((t) => t.id && t.url && !t.url.startsWith("chrome-extension://")) || null;
  } catch (_) {}
  return null;
}

/**
 * Open In-Page Floating Drawer on Active Web Tab
 * Pinned to the right (right: 0), floating on top of page layer without shifting layout.
 */
async function openTabDrawer(tab) {
  tab = await resolveActiveTab(tab);
  if (!tab?.id) return { status: "ERROR", error: "NO_ACTIVE_TAB" };

  // Don't inject on internal restricted browser pages
  if (
    !tab.url ||
    tab.url.startsWith("chrome://") ||
    tab.url.startsWith("edge://") ||
    tab.url.startsWith("about:") ||
    tab.url.startsWith("chrome-extension://")
  ) {
    return { status: "RESTRICTED", url: tab.url };
  }

  // 1. Dispatch OPEN_DRAWER to in-page content script
  try {
    const res = await chrome.tabs.sendMessage(tab.id, { action: "OPEN_DRAWER" });
    if (res?.status === "OK") return { status: "OK", isOpen: true };
  } catch (_) {}

  // 2. Dynamically inject if not ready
  try {
    await chrome.scripting.insertCSS({
      target: { tabId: tab.id },
      files: ["content/content.css"]
    });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content/content.js"]
    });
    await new Promise((r) => setTimeout(r, 80));
    const res = await chrome.tabs.sendMessage(tab.id, { action: "OPEN_DRAWER" });
    return res || { status: "OK", isOpen: true };
  } catch (injectErr) {
    console.warn("[Tespad Background] Injection failed on tab:", tab.id, injectErr);
    return { status: "ERROR", error: injectErr.message };
  }
}

/**
 * Toggle In-Page Floating Drawer on Active Web Tab
 * Pinned to the right (right: 0), floating on top of page layer without shifting layout.
 */
async function toggleTabDrawer(tab) {
  tab = await resolveActiveTab(tab);
  if (!tab?.id) return { status: "ERROR", error: "NO_ACTIVE_TAB" };

  // Don't inject on internal restricted browser pages
  if (
    !tab.url ||
    tab.url.startsWith("chrome://") ||
    tab.url.startsWith("edge://") ||
    tab.url.startsWith("about:") ||
    tab.url.startsWith("chrome-extension://")
  ) {
    return { status: "RESTRICTED", url: tab.url };
  }

  // Dispatch TOGGLE_DRAWER to in-page content script
  try {
    const res = await chrome.tabs.sendMessage(tab.id, { action: "TOGGLE_DRAWER" });
    if (res?.status === "OK") return res;
  } catch (err) {
    // Dynamically inject if not ready
    try {
      await chrome.scripting.insertCSS({
        target: { tabId: tab.id },
        files: ["content/content.css"]
      });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content/content.js"]
      });
      await new Promise((r) => setTimeout(r, 80));
      const res = await chrome.tabs.sendMessage(tab.id, { action: "TOGGLE_DRAWER" });
      return res || { status: "OK", isOpen: true };
    } catch (injectErr) {
      console.warn("[Tespad Background] Injection failed on tab:", tab.id, injectErr);
      return { status: "ERROR", error: injectErr.message };
    }
  }
}

// Message listener
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "OPEN_DRAWER") {
    const targetTab = message.tabId ? { id: message.tabId, url: message.url } : sender?.tab;
    openTabDrawer(targetTab).then((res) => sendResponse(res || { status: "OK" }));
    return true;
  }
  if (message.action === "TOGGLE_DRAWER") {
    const targetTab = message.tabId ? { id: message.tabId, url: message.url } : sender?.tab;
    toggleTabDrawer(targetTab).then((res) => sendResponse(res || { status: "OK" }));
    return true;
  }
  if (message.action === "PING") {
    sendResponse({ status: "PONG" });
    return true;
  }
});
