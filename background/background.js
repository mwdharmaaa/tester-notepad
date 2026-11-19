// Tester Notepad - Background Service Worker
// Manages initial data seeding, commands, and dedicated floating window lifecycle

const DEFAULT_SERVERS = [
  {
    id: "srv_1",
    code: "https://staging-api.tester.local:8443"
  }
];

const DEFAULT_ACCOUNTS = [
  {
    id: "acc_1",
    email: "admin@tester.local",
    password: "AdminPass2026!"
  },
  {
    id: "acc_2",
    email: "user@testmail.com",
    password: "UserPass@1234"
  },
  {
    id: "acc_3",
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

// Floating Window ID tracker
let floatingWindowId = null;
let activeFloatingPort = null;
let isToggling = false;

// Track port connection from floating window
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === "tester-notepad-floating") {
    activeFloatingPort = port;
    port.onMessage.addListener((msg) => {
      if (msg?.type === "FLOATING_MOUNTED" && msg.windowId) {
        floatingWindowId = msg.windowId;
      }
    });
    port.onDisconnect.addListener(() => {
      if (activeFloatingPort === port) {
        activeFloatingPort = null;
      }
    });
  }
});

// Track when window is closed by user (via OS close button or window.close)
chrome.windows.onRemoved.addListener((closedWinId) => {
  if (closedWinId === floatingWindowId) {
    floatingWindowId = null;
    activeFloatingPort = null;
  }
});

/**
 * Calculate optimal bounds for right-side floating window
 * Pinned to the right side (KANAN) on top of Chrome.
 * Safe for display resolution (e.g. 1366x768).
 */
async function computeFloatingBounds() {
  let screenWidth = 1366;
  let screenHeight = 768;
  let workLeft = 0;
  let workTop = 27;

  // 1. Query display information if available
  try {
    if (chrome.system && chrome.system.display) {
      const displays = await chrome.system.display.getInfo();
      if (displays && displays.length > 0) {
        const primary = displays.find((d) => d.isPrimary) || displays[0];
        if (primary?.workArea) {
          screenWidth = primary.workArea.width;
          screenHeight = primary.workArea.height;
          workLeft = primary.workArea.left || 0;
          workTop = primary.workArea.top || 0;
        } else if (primary?.bounds) {
          screenWidth = primary.bounds.width;
          screenHeight = primary.bounds.height;
          workLeft = primary.bounds.left || 0;
          workTop = primary.bounds.top || 0;
        }
      }
    }
  } catch (_) {}

  // 2. Query focused Chrome window bounds
  try {
    const curWin = await chrome.windows.getLastFocused();
    if (curWin && curWin.width && curWin.width > 600) {
      if (curWin.width < screenWidth) {
        screenWidth = curWin.width;
      }
      if (curWin.left !== undefined && curWin.left > 0) {
        workLeft = curWin.left;
      }
    }
  } catch (_) {}

  const width = Math.min(390, Math.floor(screenWidth * 0.4));
  const top = Math.max(workTop + 8, 32);
  const height = Math.min(680, Math.max(450, screenHeight - (top - workTop) - 16));
  const left = Math.max(0, workLeft + screenWidth - width - 12);

  return { width, height, left, top };
}

/**
 * Toggle Floating Notepad Window
 * Creates a dedicated minimal popup window that floats ON TOP of Chrome.
 * - Chrome layer is below, extension layer is on top.
 * - DOES NOT shrink, squeeze, or shift ("bukan ngegeser") the Chrome page.
 * - Works 100% reliably on Chrome New Tab (dashboard) and all websites.
 * - Pure extension UI: no omnibox, no tabs, no address bar ("murni ext").
 * - Non-blocking to the underlying browser; stays open when clicking outside.
 * - Closed strictly via Alt+L, clicking the extension icon, or clicking [X].
 */
async function toggleFloatingNotepad() {
  if (isToggling) return;
  isToggling = true;

  try {
    // 1. If window is already tracked, close it (Toggle OFF)
    if (floatingWindowId !== null) {
      try {
        const existing = await chrome.windows.get(floatingWindowId);
        if (existing) {
          if (activeFloatingPort) {
            try {
              activeFloatingPort.postMessage({ action: "CLOSE_WINDOW" });
            } catch (_) {}
          }
          await chrome.windows.remove(floatingWindowId);
          floatingWindowId = null;
          activeFloatingPort = null;
          return;
        }
      } catch (_) {
        floatingWindowId = null;
        activeFloatingPort = null;
      }
    }

    // 2. Search if any open window contains floating.html (in case service worker restarted)
    try {
      const allWins = await chrome.windows.getAll({ populate: true });
      for (const win of allWins) {
        if (win.type === "popup" && win.tabs) {
          const hasOurTab = win.tabs.some(
            (t) => t.url && t.url.includes("floating/floating.html")
          );
          if (hasOurTab) {
            await chrome.windows.remove(win.id);
            floatingWindowId = null;
            activeFloatingPort = null;
            return;
          }
        }
      }
    } catch (_) {}

    // 3. Toggle ON: Create new floating window positioned on the right side
    const bounds = await computeFloatingBounds();

    const createdWin = await chrome.windows.create({
      url: chrome.runtime.getURL("floating/floating.html"),
      type: "popup",
      width: bounds.width,
      height: bounds.height,
      left: bounds.left,
      top: bounds.top,
      focused: true
    });

    floatingWindowId = createdWin.id;

    // Enforce positioning on Linux Wayland/X11
    if (createdWin?.id) {
      setTimeout(async () => {
        try {
          await chrome.windows.update(createdWin.id, {
            left: bounds.left,
            top: bounds.top,
            width: bounds.width,
            height: bounds.height,
            focused: true
          });
        } catch (_) {}
      }, 50);
    }
  } catch (err) {
    console.error("[Tester Notepad] Error toggling floating window:", err);
  } finally {
    setTimeout(() => {
      isToggling = false;
    }, 250);
  }
}

// 1. Keyboard Shortcut (Alt+L) Trigger
chrome.commands.onCommand.addListener(async (command) => {
  if (command === "toggle_drawer" || command === "_execute_action") {
    await toggleFloatingNotepad();
  }
});

// 2. Toolbar Icon Click Trigger
chrome.action.onClicked.addListener(async () => {
  await toggleFloatingNotepad();
});

// 3. Message Listener
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "TOGGLE_FLOATING_NOTEPAD" || message.action === "TOGGLE_DRAWER") {
    toggleFloatingNotepad().then(() => sendResponse({ status: "OK" }));
    return true;
  }
  if (message.action === "CLOSE_FLOATING") {
    if (floatingWindowId !== null) {
      chrome.windows.remove(floatingWindowId).catch(() => {});
      floatingWindowId = null;
    }
    sendResponse({ status: "OK" });
    return true;
  }
  if (message.action === "PING") {
    sendResponse({ status: "PONG", floatingWindowId });
    return true;
  }
});
