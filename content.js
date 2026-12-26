(() => {
  if (window.__AICN_INITIALIZED__) return;
  window.__AICN_INITIALIZED__ = true;

  const PLATFORM_CONFIGS = [
    {
      name: "ChatGPT",
      hosts: ["chatgpt.com", "chat.openai.com"],
      userSelector: [
        '[data-message-author-role="user"]',
        '[data-turn="user"]',
        '[data-message-role="user"]',
        '[data-conversation-role="user"]',
        '[data-content-search-unit-key$=":user"]',
        '[data-chatgpt-search-unit-key$=":user"]',
        '[data-testid="user-message"]'
      ].join(", "),
      assistantSelector: [
        '[data-message-author-role="assistant"]',
        '[data-turn="assistant"]',
        '[data-message-role="assistant"]',
        '[data-conversation-role="assistant"]',
        '[data-content-search-unit-key$=":assistant"]',
        '[data-chatgpt-search-unit-key$=":assistant"]',
        '[data-testid="assistant-message"]',
        '[data-turn-response="answer"]'
      ].join(", "),
      userTextSelector: null,
      assistantTextSelector: null,
      stripPrefixRegex: /^(You said|ChatGPT said):\s*/i,
      noiseSelectors: [
        "button",
        "svg",
        ".sr-only",
        ".visually-hidden",
        '[aria-hidden="true"]',
        '[data-message-role="tool"]',
        '[data-message-role="system"]',
        '[data-message-phase="commentary"]',
        '[data-testid^="cot-v5"]',
        "[data-block-actions]",
        "[data-code-block-controls]"
      ]
    },
    {
      name: "Gemini",
      hosts: ["gemini.google.com"],
      userSelector: "user-query",
      assistantSelector: "model-response",
      userTextSelector: ".query-text, .query-content",
      assistantTextSelector: "message-content",
      stripPrefixRegex: null,
      noiseSelectors: [".cdk-visually-hidden", "model-thoughts", "mat-icon", "button", "svg"]
    },
    {
      name: "Claude",
      hosts: ["claude.ai"],
      userSelector: '[data-testid="user-message"]',
      assistantSelector: ".font-claude-response, .font-claude-message",
      userTextSelector: null,
      assistantTextSelector: null,
      stripPrefixRegex: null,
      noiseSelectors: ["button", "svg", ".sr-only"]
    },
    {
      name: "Perplexity",
      hosts: ["perplexity.ai", "www.perplexity.ai"],
      userSelector: '[data-testid="user-query"], h1.group\\/query',
      assistantSelector: ".prose",
      userTextSelector: null,
      assistantTextSelector: null,
      stripPrefixRegex: null,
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
    scanTimer: null,
    urlTimers: []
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

  // --- UI Mounting (Shadow DOM on <html> to avoid React body hydration conflicts) ---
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
  headerActions.append(refreshBtn);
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
    const container = document.documentElement || document.body;
    if (!container) return;
    if (!document.getElementById("aicn-root")) {
      container.appendChild(host);
    }
  }

  // --- DOM Visibility & Extraction Helpers ---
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

  function isVisibleInLayout(el) {
    if (!el || !el.isConnected) return false;

    let cur = el;
    while (cur && cur !== document.documentElement) {
      if (cur.hasAttribute("hidden") || cur.hasAttribute("inert")) {
        return false;
      }
      const cs = window.getComputedStyle(cur);
      if (
        cs.display === "none" ||
        cs.visibility === "hidden" ||
        cs.visibility === "collapse" ||
        cs.contentVisibility === "hidden"
      ) {
        return false;
      }
      cur = cur.parentElement;
    }

    const visualTarget = getVisualTarget(el);
    const visualStyle = window.getComputedStyle(visualTarget);
    if (visualStyle.display !== "contents") {
      const rect = visualTarget.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        return false;
      }
    }

    return true;
  }

  function getActiveScope() {
    if (activeConfig.name !== "ChatGPT") return document;

    const visibleMains = Array.from(document.querySelectorAll("main")).filter(isVisibleInLayout);
    if (visibleMains.length === 0) return null;
    if (visibleMains.length === 1) return visibleMains[0];

    return visibleMains.reduce((best, current) => {
      const bestRect = best.getBoundingClientRect();
      const curRect = current.getBoundingClientRect();
      return curRect.width * curRect.height >= bestRect.width * bestRect.height ? current : best;
    });
  }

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

    let text = (clone.textContent || "").replace(/\s+/g, " ").trim();
    if (activeConfig.stripPrefixRegex) {
      text = text.replace(activeConfig.stripPrefixRegex, "");
    }
    return text;
  }

  function truncate(text, maxLen) {
    if (!text) return "";
    return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
  }

  function extractTurns() {
    const scope = getActiveScope();
    if (!scope) return [];

    const combinedSelector = `${activeConfig.userSelector}, ${activeConfig.assistantSelector}`;
    const rawNodes = Array.from(scope.querySelectorAll(combinedSelector)).filter(isVisibleInLayout);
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
  function getScrollContainer(el) {
    let current = el ? el.parentElement : null;
    while (current && current !== document.body && current !== document.documentElement) {
      const style = window.getComputedStyle(current);
      const overflowY = style.overflowY;
      const canScroll =
        (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") &&
        current.clientHeight >= 200 &&
        current.scrollHeight > current.clientHeight + 2;
      if (canScroll) return current;
      current = current.parentElement;
    }
    return null;
  }

  function scrollElementToView(el) {
    const scroller = getScrollContainer(el);
    if (scroller) {
      const scrollerRect = scroller.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const topOffset = elRect.top - scrollerRect.top + scroller.scrollTop - 88;
      scroller.scrollTo({
        top: Math.max(0, topOffset),
        behavior: "smooth"
      });
    } else {
      el.scrollIntoView({
        behavior: "smooth",
        block: "start",
        inline: "nearest"
      });
    }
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

    if (!targetEl || !targetEl.isConnected || !isVisibleInLayout(targetEl)) {
      scanConversation(true);
      turn = state.turns[turnIndex];
      targetEl = role === "user" ? turn?.userEl : turn?.assistantEl;
    }

    if (!targetEl || !targetEl.isConnected || !isVisibleInLayout(targetEl)) return;

    const visualTarget = getVisualTarget(targetEl);
    scrollElementToView(visualTarget);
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

      const numTd = document.createElement("td");
      numTd.className = "col-num";
      numTd.textContent = String(turn.turnNumber);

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

  function clearUrlTimers() {
    for (const id of state.urlTimers) {
      window.clearTimeout(id);
    }
    state.urlTimers = [];
  }

  function handleUrlChange() {
    if (window.location.href === state.lastUrl) return;
    state.lastUrl = window.location.href;
    state.activeKey = null;
    state.lastSignature = "";
    state.filterText = "";
    state.turns = [];
    searchInput.value = "";
    renderTable();

    clearUrlTimers();
    [150, 500, 1200].forEach((delay) => {
      const id = window.setTimeout(() => scanConversation(false), delay);
      state.urlTimers.push(id);
    });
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
  refreshBtn.addEventListener("click", () => scanConversation(true));

  // Close panel when clicking or tapping outside of it.
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!state.isOpen) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;

      const path = typeof event.composedPath === "function" ? event.composedPath() : [];
      if (path.includes(panel) || path.includes(fab) || (path.length === 0 && event.target === host)) {
        return;
      }

      setPanelOpen(false);
    },
    true
  );

  searchInput.addEventListener("input", (event) => {
    state.filterText = event.target.value;
    renderTable();
  });

  searchInput.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") {
      event.stopPropagation();
    }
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

  try {
    if (window.navigation && typeof window.navigation.addEventListener === "function") {
      window.navigation.addEventListener("navigatesuccess", handleUrlChange);
    }
  } catch {
    // Ignore if Navigation API is restricted in this context.
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message && message.type === "AICN_TOGGLE") {
      setPanelOpen(!state.isOpen);
      sendResponse({ ok: true, isOpen: state.isOpen });
    }
  });

  const observer = new MutationObserver((mutations) => {
    if (window.location.href !== state.lastUrl) {
      handleUrlChange();
      return;
    }

    const relevant = mutations.some(
      (m) => m.target !== host && !host.contains(m.target)
    );
    if (relevant) {
      scheduleScan(300);
    }
  });

  mountRoot();
  scanConversation(true);

  const observeTarget = document.documentElement || document.body;
  if (observeTarget) {
    observer.observe(observeTarget, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["style", "class", "hidden", "inert"]
    });
  }

  // Fallback watchdog: catches silent route transitions and hidden/detached turns on same-URL resets.
  window.setInterval(() => {
    handleUrlChange();
    if (
      state.turns.length > 0 &&
      state.turns.some((t) => !t.userEl || !t.userEl.isConnected || !isVisibleInLayout(t.userEl))
    ) {
      scanConversation(true);
    }
  }, 1000);
})();