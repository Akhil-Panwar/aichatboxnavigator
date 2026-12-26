(() => {
  // Prevent duplicate initialization if injected programmatically after already loading.
  if (window.__AICN_INITIALIZED__) return;
  window.__AICN_INITIALIZED__ = true;

  const PLATFORM_CONFIGS = [
    {
      name: "ChatGPT",
      hosts: ["chatgpt.com", "chat.openai.com"],
      userSelector: '[data-message-author-role="user"]',
      assistantSelector: '[data-message-author-role="assistant"]',
      userTextSelector: ".whitespace-pre-wrap",
      assistantTextSelector: ".markdown",
      noiseSelectors: ["button", "svg", ".sr-only"]
    },
    {
      name: "Gemini",
      hosts: ["gemini.google.com"],
      userSelector: "user-query",
      assistantSelector: "model-response",
      userTextSelector: ".query-text, .query-content",
      assistantTextSelector: "message-content",
      noiseSelectors: [".cdk-visually-hidden", "model-thoughts", "mat-icon", "button", "svg"]
    },
    {
      name: "Claude",
      hosts: ["claude.ai"],
      userSelector: '[data-testid="user-message"]',
      assistantSelector: ".font-claude-response, .font-claude-message",
      userTextSelector: null,
      assistantTextSelector: null,
      noiseSelectors: ["button", "svg", ".sr-only"]
    },
    {
      name: "Perplexity",
      hosts: ["perplexity.ai", "www.perplexity.ai"],
      userSelector: '[data-testid="user-query"], h1.group\\/query',
      assistantSelector: ".prose",
      userTextSelector: null,
      assistantTextSelector: null,
      noiseSelectors: ["button", "svg", ".sr-only"]
    }
  ];

  const activeConfig = PLATFORM_CONFIGS.find((cfg) =>
    cfg.hosts.includes(window.location.hostname)
  );
  if (!activeConfig) return;

  const state = {
    isOpen: false,
    turns: [],
    lastSignature: "",
    lastUrl: window.location.href,
    filterText: "",
    activeKey: null,
    scanTimer: null
  };

  const STYLES = `
    :host {
      all: initial;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }

    * {
      box-sizing: border-box;
    }

    .aicn-fab {
      position: fixed;
      right: 18px;
      bottom: 88px;
      z-index: 2147483646;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 9px 14px;
      border-radius: 999px;
      border: 1px solid rgba(148, 163, 184, 0.35);
      background: #0f172a;
      color: #f8fafc;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.35);
      transition: transform 0.15s ease, background 0.15s ease;
    }

    .aicn-fab:hover {
      background: #1e293b;
      transform: translateY(-1px);
    }

    .aicn-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 22px;
      height: 20px;
      padding: 0 6px;
      border-radius: 999px;
      background: #6366f1;
      color: #ffffff;
      font-size: 11px;
      font-weight: 700;
    }

    .aicn-panel {
      position: fixed;
      top: 16px;
      right: 16px;
      bottom: 16px;
      width: min(470px, calc(100vw - 32px));
      z-index: 2147483647;
      display: none;
      flex-direction: column;
      background: #0f172a;
      color: #e2e8f0;
      border: 1px solid rgba(148, 163, 184, 0.25);
      border-radius: 14px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
      overflow: hidden;
    }

    .aicn-panel.open {
      display: flex;
    }

    .aicn-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 12px 14px;
      background: #1e293b;
      border-bottom: 1px solid rgba(148, 163, 184, 0.2);
    }

    .aicn-title-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .aicn-title {
      font-size: 14px;
      font-weight: 700;
      color: #f8fafc;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .aicn-header-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .aicn-icon-btn {
      border: 1px solid rgba(148, 163, 184, 0.25);
      background: #0f172a;
      color: #cbd5e1;
      border-radius: 8px;
      padding: 5px 9px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    .aicn-icon-btn:hover {
      background: #334155;
      color: #ffffff;
    }

    .aicn-search-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      border-bottom: 1px solid rgba(148, 163, 184, 0.16);
      background: #0f172a;
    }

    .aicn-search-input {
      width: 100%;
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid rgba(148, 163, 184, 0.3);
      background: #1e293b;
      color: #f8fafc;
      font-size: 13px;
      outline: none;
    }

    .aicn-search-input:focus {
      border-color: #818cf8;
      box-shadow: 0 0 0 2px rgba(129, 140, 248, 0.25);
    }

    .aicn-table-wrap {
      flex: 1;
      overflow-y: auto;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 12.5px;
    }

    thead th {
      position: sticky;
      top: 0;
      z-index: 1;
      text-align: left;
      padding: 9px 10px;
      background: #1e293b;
      color: #94a3b8;
      font-weight: 600;
      border-bottom: 1px solid rgba(148, 163, 184, 0.2);
    }

    th.col-num { width: 40px; text-align: center; }
    th.col-q { width: 48%; }
    th.col-a { width: auto; }

    tbody tr {
      border-bottom: 1px solid rgba(148, 163, 184, 0.12);
    }

    tbody tr:hover {
      background: rgba(99, 102, 241, 0.08);
    }

    td {
      padding: 6px;
      vertical-align: top;
    }

    td.col-num {
      text-align: center;
      color: #94a3b8;
      font-weight: 600;
      padding-top: 10px;
    }

    .aicn-cell-btn {
      width: 100%;
      text-align: left;
      border: 1px solid transparent;
      border-radius: 8px;
      background: transparent;
      color: #e2e8f0;
      padding: 6px 8px;
      cursor: pointer;
      font: inherit;
      line-height: 1.38;
      transition: background 0.12s ease, border-color 0.12s ease;
    }

    .aicn-cell-btn:hover:not(:disabled) {
      background: rgba(99, 102, 241, 0.18);
      border-color: rgba(129, 140, 248, 0.45);
    }

    .aicn-cell-btn.active {
      background: rgba(99, 102, 241, 0.28);
      border-color: #818cf8;
    }

    .aicn-cell-btn:disabled {
      color: #64748b;
      font-style: italic;
      cursor: default;
    }

    .aicn-clamp {
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
      word-break: break-word;
    }

    .aicn-empty {
      padding: 28px 16px;
      text-align: center;
      color: #94a3b8;
      font-size: 13px;
    }

    .aicn-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 14px;
      font-size: 11.5px;
      color: #94a3b8;
      background: #1e293b;
      border-top: 1px solid rgba(148, 163, 184, 0.18);
    }
  `;

  // --- UI Mounting (Shadow DOM) ---
  const host = document.createElement("div");
  host.id = "aicn-root";
  const shadow = host.attachShadow({ mode: "open" });

  if ("adoptedStyleSheets" in shadow && typeof CSSStyleSheet === "function") {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(STYLES);
      shadow.adoptedStyleSheets = [sheet];
    } catch {
      const styleEl = document.createElement("style");
      styleEl.textContent = STYLES;
      shadow.appendChild(styleEl);
    }
  } else {
    const styleEl = document.createElement("style");
    styleEl.textContent = STYLES;
    shadow.appendChild(styleEl);
  }

  // Floating toggle button
  const fab = document.createElement("button");
  fab.type = "button";
  fab.className = "aicn-fab";
  fab.title = "Open Chat Table Navigator (Alt+Shift+T)";

  const fabLabel = document.createElement("span");
  fabLabel.textContent = "Chat Table";
  const fabBadge = document.createElement("span");
  fabBadge.className = "aicn-badge";
  fabBadge.textContent = "0";
  fab.append(fabLabel, fabBadge);

  // Slide-over panel
  const panel = document.createElement("aside");
  panel.className = "aicn-panel";
  panel.setAttribute("aria-label", "AI Chat Table Navigator");

  const header = document.createElement("div");
  header.className = "aicn-header";

  const titleWrap = document.createElement("div");
  titleWrap.className = "aicn-title-wrap";
  const titleEl = document.createElement("span");
  titleEl.className = "aicn-title";
  titleEl.textContent = `${activeConfig.name} Chat Index`;
  const countBadge = document.createElement("span");
  countBadge.className = "aicn-badge";
  countBadge.textContent = "0";
  titleWrap.append(titleEl, countBadge);

  const headerActions = document.createElement("div");
  headerActions.className = "aicn-header-actions";
  const refreshBtn = document.createElement("button");
  refreshBtn.type = "button";
  refreshBtn.className = "aicn-icon-btn";
  refreshBtn.textContent = "Refresh";
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "aicn-icon-btn";
  closeBtn.textContent = "Close";
  headerActions.append(refreshBtn, closeBtn);
  header.append(titleWrap, headerActions);

  const searchBar = document.createElement("div");
  searchBar.className = "aicn-search-bar";
  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "aicn-search-input";
  searchInput.placeholder = "Filter questions or responses...";
  searchBar.appendChild(searchInput);

  const tableWrap = document.createElement("div");
  tableWrap.className = "aicn-table-wrap";

  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  [
    { text: "#", cls: "col-num" },
    { text: "Question (Click to jump)", cls: "col-q" },
    { text: "Response (Click to jump)", cls: "col-a" }
  ].forEach(({ text, cls }) => {
    const th = document.createElement("th");
    th.className = cls;
    th.textContent = text;
    headRow.appendChild(th);
  });
  thead.appendChild(headRow);

  const tbody = document.createElement("tbody");
  table.append(thead, tbody);
  tableWrap.appendChild(table);

  const footer = document.createElement("div");
  footer.className = "aicn-footer";
  const footerStatus = document.createElement("span");
  footerStatus.textContent = "Click any question or reply";
  const footerHint = document.createElement("span");
  footerHint.textContent = "Shortcut: Alt+Shift+T";
  footer.append(footerStatus, footerHint);

  panel.append(header, searchBar, tableWrap, footer);
  shadow.append(fab, panel);

  function mountRoot() {
    if (!document.body) return;
    if (!document.getElementById("aicn-root")) {
      document.body.appendChild(host);
    }
  }

  // --- DOM Extraction Helpers ---
  function filterNestedElements(elements) {
    const set = new Set(elements);
    return elements.filter((el) => {
      let parent = el.parentElement;
      while (parent) {
        if (set.has(parent)) return false;
        parent = parent.parentElement;
      }
      return true;
    });
  }

  function extractCleanText(element, preferredChildSelector, noiseSelectors) {
    if (!element) return "";
    const source =
      (preferredChildSelector && element.querySelector(preferredChildSelector)) || element;
    const clone = source.cloneNode(true);

    if (noiseSelectors && noiseSelectors.length > 0) {
      clone.querySelectorAll(noiseSelectors.join(",")).forEach((node) => node.remove());
    }

    return (clone.textContent || "").replace(/\s+/g, " ").trim();
  }

  function truncate(text, maxLen) {
    if (!text) return "";
    return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
  }

  function extractTurns() {
    const combinedSelector = `${activeConfig.userSelector}, ${activeConfig.assistantSelector}`;
    const rawNodes = Array.from(document.querySelectorAll(combinedSelector));
    const topLevelNodes = filterNestedElements(rawNodes);

    const turns = [];
    let currentTurn = null;

    for (const node of topLevelNodes) {
      const isUser = node.matches(activeConfig.userSelector);
      if (isUser) {
        const questionText =
          extractCleanText(node, activeConfig.userTextSelector, activeConfig.noiseSelectors) ||
          "[Attachment / Non-text prompt]";

        currentTurn = {
          turnIndex: turns.length,
          turnNumber: turns.length + 1,
          userEl: node,
          assistantEl: null,
          questionText,
          responseText: ""
        };
        turns.push(currentTurn);
      } else if (currentTurn) {
        // Keep the first assistant block as the scroll anchor so clicking jumps to the start.
        if (!currentTurn.assistantEl) {
          currentTurn.assistantEl = node;
        }
        const chunkText = extractCleanText(
          node,
          activeConfig.assistantTextSelector,
          activeConfig.noiseSelectors
        );
        if (chunkText) {
          currentTurn.responseText = currentTurn.responseText
            ? `${currentTurn.responseText} ${chunkText}`
            : chunkText;
        }
      }
      // Assistant greetings appearing before any user prompt are intentionally skipped.
    }

    return turns;
  }

  function computeSignature(turns) {
    return turns
      .map(
        (t) =>
          `${t.turnNumber}|${t.questionText.slice(0, 80)}|${t.responseText.slice(0, 80)}|${
            t.assistantEl ? 1 : 0
          }`
      )
      .join("\n");
  }

  // --- Navigation & Highlight ---
  function getVisualTarget(el) {
    if (!el) return null;
    const style = window.getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    if (style.display === "contents" || (rect.height === 0 && el.firstElementChild)) {
      const visibleChild = Array.from(el.children).find(
        (child) => child.getBoundingClientRect().height > 0
      );
      if (visibleChild) return visibleChild;
    }
    return el;
  }

  function highlightElement(el) {
    if (!el || typeof el.animate !== "function") return;
    el.animate(
      [
        {
          outline: "2px solid #6366f1",
          outlineOffset: "4px",
          backgroundColor: "rgba(99, 102, 241, 0.22)"
        },
        {
          outline: "2px solid #6366f1",
          outlineOffset: "4px",
          backgroundColor: "rgba(99, 102, 241, 0.12)",
          offset: 0.7
        },
        {
          outline: "2px solid transparent",
          outlineOffset: "4px",
          backgroundColor: "transparent"
        }
      ],
      { duration: 1800, easing: "ease-out" }
    );
  }

  function jumpToTurn(turnIndex, role) {
    let turn = state.turns[turnIndex];
    let targetEl = role === "user" ? turn?.userEl : turn?.assistantEl;

    // Re-scan if SPA re-rendered and detached the cached DOM reference.
    if (!targetEl || !targetEl.isConnected) {
      scanConversation(true);
      turn = state.turns[turnIndex];
      targetEl = role === "user" ? turn?.userEl : turn?.assistantEl;
    }

    if (!targetEl || !targetEl.isConnected) return;

    const visualTarget = getVisualTarget(targetEl);
    visualTarget.scrollIntoView({
      behavior: "smooth",
      block: "center",
      inline: "nearest"
    });
    highlightElement(visualTarget);

    state.activeKey = `${turnIndex}:${role}`;
    renderTable();
  }

  // --- Rendering ---
  function renderTable() {
    const prevScrollTop = tableWrap.scrollTop;
    const query = state.filterText.trim().toLowerCase();

    const filteredTurns = query
      ? state.turns.filter(
          (t) =>
            t.questionText.toLowerCase().includes(query) ||
            t.responseText.toLowerCase().includes(query) ||
            String(t.turnNumber) === query
        )
      : state.turns;

    const total = state.turns.length;
    fabBadge.textContent = String(total);
    countBadge.textContent = String(total);
    footerStatus.textContent = query
      ? `Showing ${filteredTurns.length} of ${total} turns`
      : `${total} turn${total === 1 ? "" : "s"} indexed`;

    tbody.textContent = "";

    if (filteredTurns.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 3;
      td.className = "aicn-empty";
      td.textContent =
        total === 0
          ? "No messages detected in this chat yet."
          : "No questions or responses match your filter.";
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    const fragment = document.createDocumentFragment();

    for (const turn of filteredTurns) {
      const tr = document.createElement("tr");

      // # Column
      const numTd = document.createElement("td");
      numTd.className = "col-num";
      numTd.textContent = String(turn.turnNumber);

      // Question Column
      const qTd = document.createElement("td");
      const qBtn = document.createElement("button");
      qBtn.type = "button";
      qBtn.className =
        "aicn-cell-btn" + (state.activeKey === `${turn.turnIndex}:user` ? " active" : "");
      qBtn.title = truncate(turn.questionText, 450);
      const qSpan = document.createElement("span");
      qSpan.className = "aicn-clamp";
      qSpan.textContent = truncate(turn.questionText, 160);
      qBtn.appendChild(qSpan);
      qBtn.addEventListener("click", () => jumpToTurn(turn.turnIndex, "user"));
      qTd.appendChild(qBtn);

      // Response Column
      const aTd = document.createElement("td");
      const aBtn = document.createElement("button");
      aBtn.type = "button";
      aBtn.className =
        "aicn-cell-btn" + (state.activeKey === `${turn.turnIndex}:assistant` ? " active" : "");
      const aSpan = document.createElement("span");
      aSpan.className = "aicn-clamp";

      if (turn.assistantEl) {
        const preview = turn.responseText || "[Media / Code response]";
        aBtn.title = truncate(preview, 450);
        aSpan.textContent = truncate(preview, 160);
        aBtn.addEventListener("click", () => jumpToTurn(turn.turnIndex, "assistant"));
      } else {
        aBtn.disabled = true;
        aSpan.textContent = "Waiting for reply…";
      }

      aBtn.appendChild(aSpan);
      aTd.appendChild(aBtn);

      tr.append(numTd, qTd, aTd);
      fragment.appendChild(tr);
    }

    tbody.appendChild(fragment);
    tableWrap.scrollTop = prevScrollTop;
  }

  function scanConversation(forceRender = false) {
    mountRoot();
    const turns = extractTurns();
    const signature = computeSignature(turns);

    if (forceRender || signature !== state.lastSignature) {
      state.turns = turns;
      state.lastSignature = signature;
      renderTable();
    }
  }

  function scheduleScan(delay = 250) {
    window.clearTimeout(state.scanTimer);
    state.scanTimer = window.setTimeout(() => scanConversation(false), delay);
  }

  function handleUrlChange() {
    if (window.location.href === state.lastUrl) return;
    state.lastUrl = window.location.href;
    state.activeKey = null;
    state.lastSignature = "";
    state.filterText = "";
    searchInput.value = "";
    scanConversation(true);
    // Re-scan once SPA finishes hydrating the newly opened thread.
    scheduleScan(600);
  }

  function setPanelOpen(open) {
    state.isOpen = open;
    panel.classList.toggle("open", open);
    fab.style.display = open ? "none" : "inline-flex";
    if (open) {
      scanConversation(true);
    }
  }

  // --- Event Wiring ---
  fab.addEventListener("click", () => setPanelOpen(true));
  closeBtn.addEventListener("click", () => setPanelOpen(false));
  refreshBtn.addEventListener("click", () => scanConversation(true));

  searchInput.addEventListener("input", (event) => {
    state.filterText = event.target.value;
    renderTable();
  });

  window.addEventListener("keydown", (event) => {
    if (event.altKey && event.shiftKey && event.code === "KeyT") {
      event.preventDefault();
      setPanelOpen(!state.isOpen);
    } else if (event.key === "Escape" && state.isOpen) {
      setPanelOpen(false);
    }
  });

  window.addEventListener("popstate", handleUrlChange);

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message && message.type === "AICN_TOGGLE") {
      setPanelOpen(!state.isOpen);
      sendResponse({ ok: true, isOpen: state.isOpen });
    }
  });

  // Observe chat DOM changes while ignoring mutations caused by our own UI host.
  const observer = new MutationObserver((mutations) => {
    if (window.location.href !== state.lastUrl) {
      handleUrlChange();
      return;
    }

    const relevant = mutations.some(
      (m) => m.target !== host && !host.contains(m.target)
    );
    if (relevant) {
      scheduleScan(250);
    }
  });

  mountRoot();
  scanConversation(true);

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // Fallback SPA URL check for silent route transitions.
  window.setInterval(handleUrlChange, 1000);
})();