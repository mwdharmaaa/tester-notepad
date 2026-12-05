# Tespad (`tester-notepad`) - Web QA Credential & Floating Drawer

Chrome Manifest V3 extension (`"name": "Tespad"`) featuring a monochrome dark/light floating credential drawer (`content/`), toolbar popup (`floating/`), one-click form autofill, server code slots, scratchpad, and dummy test-data generators built with zero external JS packages.

## Key Capabilities

- **Non-Blocking Right-Side Shadow DOM Drawer (`content/content.js`)**: Injects an Open Shadow DOM overlay (`#tester-notepad-root`, `z-index: 2147483647`) with `pointer-events: none` on the host so users can click, type, scroll, and submit forms on the underlying page without closing the drawer.
- **Toolbar Floating Popup (`floating/floating.html`)**: Mapped to `action.default_popup` in `manifest.json`, providing synchronized access to server codes, credentials, autofill, scratchpad, and dummy generators.
- **Top-Priority Server Codes**: Dedicated top tier for server/staging codes, host ports, or URLs with optional labels, one-click copy, and deletion.
- **Account Credentials & One-Click Autofill**: Stores labeled credentials (`name`, `email`, `password`) with copy buttons, password reveal, edit/delete actions, Clear All, and cross-framework autofill setting `.value` while dispatching `input`, `change`, and `blur` (`bubbles: true`).
- **Auto-Saved Scratchpad & JSON Backup (`content/content.js`)**: Real-time scratchpad synced to `chrome.storage.local` plus `Blob` JSON export and `FileReader` import inside the content drawer.
- **Dummy Test-Data Generators**:
  - **In-Page Drawer (`content/content.js`, 7 generators)**: Random Test Email (`tester.<timestamp>@testmail.local`), Strong Password (12 chars), `0812` Phone, 16-digit NIK, Visa `4242` Card, UUID v4, and Lorem Ipsum.
  - **Popup / Sidepanel (`floating/floating.js`, `sidepanel/sidepanel.js`, 5 generators)**: 16-digit NIK, Luhn-valid Visa Card, `+62` Phone, UUID v4, and ISO/Unix Timestamp.

## Keyboard Shortcuts

- `Alt + L` (on web pages): Capture-phase listener in `content/content.js` toggles the Shadow DOM drawer (`800ms` deduplication). Note: `Alt + L` is also bound to `_execute_action` in `manifest.json` to open `floating/floating.html`.
- `Esc` (inside `floating/floating.html` only): Closes the popup window. (`content/content.js` does not bind `Esc` or `Alt + N`.)

## Technology Stack and Functional Breakdown

### 1. Core Languages and Standards
- **Vanilla JavaScript (ES2020+, `"use strict"`, IIFEs)**: Zero npm packages or bundlers across `background/background.js` (217 lines), `content/content.js` (2,188 lines), `floating/floating.js` (865 lines), `sidepanel/sidepanel.js` (636 lines), `newtab/newtab.js`, and `popup/popup.js`.
- **HTML5 & CSS3**: Monochrome UI stylesheets (`content/content.css`, `floating/floating.css`, `sidepanel/sidepanel.css`, `newtab/newtab.css`, `popup/popup.css`) using CSS custom properties, Flexbox, Grid, and OS system sans/monospace font stacks with inline SVGs (`Icons` in `content.js` and inline `<svg>` in HTML surfaces).
- **Python 3 + Pillow (`generate_icons.py`)**: Generates monochrome `icons/icon{16,32,48,128}.png` assets via `PIL.Image` and `PIL.ImageDraw`.
- **Bash & PowerShell**: `runapp.sh`, `runapp.ps1`, `test.sh`, and `test.ps1`.

### 2. Chrome Manifest V3 Platform and APIs (`manifest.json`)
- **Permissions & Injection**: Declares `storage`, `clipboardWrite`, `activeTab`, `scripting`, `tabs`, and `host_permissions: ["<all_urls>"]`. Injects `content/content.js` + `content/content.css` on `<all_urls>` at `document_idle`; exposes `content/*`, `icons/*`, `test/*`, and `newtab/*` via `web_accessible_resources`.
- **Chrome APIs Used**:
  - `chrome.storage.local` & `chrome.storage.onChanged`: Seeds defaults on `chrome.runtime.onInstalled` (`background.js`) and syncs `serverCodes`, `accounts`, `scratchpad`, and `settings` live across drawer and popup surfaces (with `localStorage` fallback `tn_servers`, `tn_accounts`, `tn_scratchpad`, `tn_settings` in `content.js` for standalone `file://` pages).
  - `chrome.scripting.insertCSS` & `chrome.scripting.executeScript`: Dynamically injects the drawer when missing (`background.js`) and executes inline credential autofill (`floating.js`).
  - `chrome.tabs.query` / `sendMessage` & `chrome.runtime.connect` (`tester-notepad-floating`, `tester-notepad-sidepanel`) + `chrome.windows.getCurrent()`.
- **Clipboard & File Web APIs**: `navigator.clipboard.writeText` (with `document.execCommand("copy")` textarea fallback), `Blob` + `URL.createObjectURL`, and `FileReader.readAsText`.

### 3. Surface Wiring Notes (`floating/` vs `sidepanel/`, `newtab/`, `popup/`)
- **Active surfaces wired in `manifest.json`**: `floating/floating.html` (`action.default_popup`) and `content/content.js` (`content_scripts`).
- **Standalone / Unregistered surfaces on disk**: `sidepanel/` (no `sidePanel` permission in `manifest.json`), `newtab/` (local New Tab clone embedding `../content/content.js`, no `chrome_url_overrides` in `manifest.json`; Chrome blocks `content_scripts` on `chrome://newtab`), and `popup/` (superseded by `floating/floating.html`).

### 4. Testing and Verification
- **`test/test_page.html`**: Interactive standalone test portal loading `../content/content.js` and `../content/content.css` directly over `file://` while logging `input`/`paste` events.
- **`test.sh` & `test.ps1`**: `test.sh` checks 21 files (including `floating/*`, `sidepanel/*`, `newtab/*`, `popup/*`), validates `manifest.json` via `python3 -m json.tool`, and runs `node -c` checks; `test.ps1` validates 15 core files and parses `manifest.json` via PowerShell `ConvertFrom-Json`.

## Quick Start & Testing

```bash
# Launch isolated Chrome profile with Tespad loaded on test/test_page.html
./runapp.sh        # Linux / macOS (or .\runapp.ps1 on Windows)

# Verify file integrity and manifest JSON
./test.sh          # Linux / macOS
.\test.ps1         # Windows PowerShell
```

Manual installation: open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select this directory.

## Directory Structure

```text
tester-notepad/
├── .gitignore
├── README.md
├── manifest.json                   # MV3 config ("Tespad", default_popup: floating/floating.html, Alt+L)
├── generate_icons.py               # Python Pillow monochrome icon generator
├── runapp.sh / runapp.ps1          # Isolated Chrome launcher opening test/test_page.html
├── test.sh   / test.ps1            # File, manifest JSON, and syntax verification scripts
├── background/background.js        # Service worker: seeding, message routing, fallback injection
├── content/
│   ├── content.js                  # Open Shadow DOM drawer, 7 dummy generators, localStorage fallback
│   └── content.css                 # Host reset styles
├── floating/                       # Active toolbar popup (floating.html, floating.css, floating.js)
├── sidepanel/                      # Standalone sidepanel UI (not wired in manifest.json)
├── newtab/                         # Local New Tab HTML clone (not wired in chrome_url_overrides)
├── popup/                          # Legacy forwarder UI (superseded by floating/)
├── icons/                          # icon16.png, icon32.png, icon48.png, icon128.png
└── test/
    └── test_page.html              # Interactive sandbox test portal
```
