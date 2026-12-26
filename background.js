const SUPPORTED_HOSTS = new Set([
  "chatgpt.com",
  "chat.openai.com",
  "gemini.google.com",
  "claude.ai",
  "perplexity.ai",
  "www.perplexity.ai"
]);

function isSupportedUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && SUPPORTED_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab || typeof tab.id !== "number" || !isSupportedUrl(tab.url)) {
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "AICN_TOGGLE" });
  } catch {
    // Tab was likely open before the extension loaded; inject once and retry.
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"]
      });
      await chrome.tabs.sendMessage(tab.id, { type: "AICN_TOGGLE" });
    } catch (err) {
      console.warn("[AI Chat Table Navigator] Unable to initialize on this tab:", err);
    }
  }
});