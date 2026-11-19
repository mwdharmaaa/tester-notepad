/**
 * Chrome New Tab Dashboard Controller
 * Handles Google Search, AI suggestions, and direct navigation
 */

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("chrome-search-form");
  const input = document.getElementById("search-input");
  const customizeBtn = document.getElementById("btn-customize-chrome");
  const aiModeBtn = document.getElementById("btn-ai-mode");

  if (form && input) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const raw = input.value.trim();
      if (!raw) return;

      const isUrl = /^https?:\/\//i.test(raw);
      const isLocalhost = /^localhost(:\d+)?/i.test(raw) || /^127\.0\.0\.1(:\d+)?/.test(raw);
      const isIpWithPort = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(:\d+)?/.test(raw);
      const isDomain = !raw.includes(" ") && raw.includes(".") && !raw.startsWith(".");

      if (isUrl) {
        window.location.href = raw;
      } else if (isLocalhost || isIpWithPort) {
        window.location.href = "http://" + raw;
      } else if (isDomain) {
        window.location.href = "https://" + raw;
      } else {
        window.location.href = "https://www.google.com/search?q=" + encodeURIComponent(raw);
      }
    });
  }

  // Suggestion Pills
  const pills = {
    "pill-brainstorm": "Brainstorm ideas for ",
    "pill-learn": "Explain to me like I am 5: ",
    "pill-write": "Help me write "
  };
  for (const [id, prefix] of Object.entries(pills)) {
    const el = document.getElementById(id);
    if (el && input) {
      el.addEventListener("click", () => {
        input.value = prefix;
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      });
    }
  }

  if (aiModeBtn && input) {
    aiModeBtn.addEventListener("click", () => {
      const q = input.value.trim();
      if (q) {
        window.location.href = "https://www.google.com/search?udm=50&q=" + encodeURIComponent(q);
      } else {
        window.location.href = "https://gemini.google.com/app?hl=id";
      }
    });
  }

  if (customizeBtn) {
    customizeBtn.addEventListener("click", () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "l",
          altKey: true,
          bubbles: true
        })
      );
    });
  }
});
