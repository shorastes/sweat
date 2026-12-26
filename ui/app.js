/* ==========================================================================
   Sweat Hub — Vanilla JS Web UI Controller
   Zero frameworks · Zero build step · Strict REST API Contract
   ========================================================================== */

(() => {
  "use strict";

  // ------------------------------------------------------------------------
  // Sync Provider Catalog (12 Supported AI Coding Agents)
  // ------------------------------------------------------------------------
  const SYNC_PROVIDERS = [
    {
      id: "opencode",
      name: "OpenCode",
      monogram: "OC",
      category: "cli",
      categoryLabel: "CLI",
      instructions: "AGENTS.md",
      skills: ".opencode/skills/",
      mcps: "opencode.json",
    },
    {
      id: "codex",
      name: "OpenAI Codex",
      monogram: "CX",
      category: "cli",
      categoryLabel: "CLI",
      instructions: "AGENTS.md",
      skills: ".agents/skills/",
      mcps: ".codex/config.toml",
    },
    {
      id: "claude",
      name: "Claude Code",
      monogram: "CC",
      category: "cli",
      categoryLabel: "CLI",
      instructions: "CLAUDE.md",
      skills: ".claude/skills/",
      mcps: ".mcp.json",
    },
    {
      id: "antigravity",
      name: "Antigravity",
      monogram: "AG",
      category: "agent",
      categoryLabel: "Agent",
      instructions: ".agents/rules/sweat.md",
      skills: ".agents/skills/",
      mcps: ".gemini/antigravity/mcp_config.json",
    },
    {
      id: "hermes",
      name: "Hermes Agent",
      monogram: "HM",
      category: "agent",
      categoryLabel: "Agent",
      instructions: "AGENTS.md",
      skills: ".hermes/skills/",
      mcps: ".hermes/config.yaml",
    },
    {
      id: "cursor",
      name: "Cursor",
      monogram: "CR",
      category: "ide",
      categoryLabel: "IDE",
      instructions: ".cursor/rules/sweat.mdc",
      skills: ".cursor/skills/",
      mcps: ".cursor/mcp.json",
    },
    {
      id: "grok",
      name: "Grok CLI",
      monogram: "GK",
      category: "cli",
      categoryLabel: "CLI",
      instructions: "AGENTS.md",
      skills: ".grok/skills/",
      mcps: ".grok/config.toml",
    },
    {
      id: "zcode",
      name: "ZCode",
      monogram: "ZC",
      category: "agent",
      categoryLabel: "Agent",
      instructions: "AGENTS.md",
      skills: ".zcode/skills/",
      mcps: ".zcode/config.json",
    },
    {
      id: "windsurf",
      name: "Windsurf",
      monogram: "WS",
      category: "ide",
      categoryLabel: "IDE",
      instructions: ".windsurf/rules/sweat.md",
      skills: ".windsurf/skills/",
      mcps: ".windsurf/mcp_config.json",
    },
    {
      id: "copilot",
      name: "GitHub Copilot",
      monogram: "CP",
      category: "ide",
      categoryLabel: "IDE",
      instructions: ".github/copilot-instructions.md",
      skills: ".github/skills/",
      mcps: ".vscode/mcp.json",
    },
    {
      id: "gemini",
      name: "Gemini CLI",
      monogram: "GM",
      category: "cli",
      categoryLabel: "CLI",
      instructions: "GEMINI.md",
      skills: ".gemini/skills/",
      mcps: ".gemini/settings.json",
    },
    {
      id: "cline",
      name: "Cline",
      monogram: "CL",
      category: "ide",
      categoryLabel: "IDE",
      instructions: ".clinerules/sweat.md",
      skills: ".cline/skills/",
      mcps: ".cline/mcp.json",
    },
  ];

  // ------------------------------------------------------------------------
  // State
  // ------------------------------------------------------------------------
  const state = {
    view: "installed",
    status: null,
    items: [],
    itemsLoaded: false,
    installedFilter: "all",
    installedQuery: "",

    exploreItems: [],
    exploreTotal: 0,
    exploreLoaded: false,
    exploreLoading: false,
    exploreFilter: "all",
    exploreQuery: "",
    installingSources: new Set(),

    mcpsFilter: "all",
    mcpsQuery: "",

    agents: [],
    agentsDetectedCount: 0,
    agentsTotalTargets: 12,
    agentsLoaded: false,
    agentsLoading: false,
    agentsError: null,
    agentsFilter: "all",
    agentsQuery: "",
    agentsImporting: new Set(),
    agentsImportStatus: {},
    syncGlobalRunning: false,
    agentsLog: [],

    syncCategory: "all",
    syncQuery: "",
    syncSelected: new Set(),
    syncRunning: new Set(),
    syncBatchRunning: false,
    syncStatus: {},
    syncLog: [],

    togglingKeys: new Set(),
    updatingRegistry: false,

    drawer: {
      open: false,
      item: null,
      kind: "",
      id: "",
      loading: false,
      format: "text",
      filename: "",
      content: "",
      mode: "formatted",
      error: null,
    },
  };

  let exploreDebounceTimer = null;
  let exploreRequestSeq = 0;
  let detectRequestSeq = 0;
  let drawerRequestSeq = 0;
  let drawerCopyTimer = null;

  // ------------------------------------------------------------------------
  // DOM Cache
  // ------------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);

  const dom = {
    sidebar: $("sidebar"),
    sidebarBackdrop: $("sidebar-backdrop"),
    btnMobileMenu: $("btn-mobile-menu"),
    btnMobileRefresh: $("btn-mobile-refresh"),
    btnSidebarClose: $("btn-sidebar-close"),

    navItems: Array.from(document.querySelectorAll(".nav-item")),
    brandLinks: Array.from(document.querySelectorAll("[data-nav-target]")),

    badgeInstalled: $("badge-installed"),
    badgeExplore: $("badge-explore"),
    badgeMcps: $("badge-mcps"),
    badgeAgents: $("badge-agents"),
    badgeSync: $("badge-sync"),

    manifestPill: $("manifest-pill"),
    manifestFilename: $("manifest-filename"),
    fetcherIndicator: $("fetcher-status-indicator"),
    fetcherDot: $("fetcher-dot"),
    fetcherLabel: $("fetcher-label"),
    projectDirShort: $("project-dir-short"),
    sweatVersion: $("sweat-version"),
    btnUpdateRegistry: $("btn-update-registry"),

    connectionBanner: $("connection-banner"),
    connectionBannerText: $("connection-banner-text"),
    btnRetryConnection: $("btn-retry-connection"),

    views: {
      installed: $("view-installed"),
      explore: $("view-explore"),
      mcps: $("view-mcps"),
      agents: $("view-agents"),
      sync: $("view-sync"),
    },

    // Installed
    installedSubtitle: $("installed-subtitle"),
    btnRefreshInstalled: $("btn-refresh-installed"),
    btnQuickAdd: $("btn-quick-add"),
    metricTotal: $("metric-total"),
    metricActive: $("metric-active"),
    metricSkills: $("metric-skills"),
    metricInstructions: $("metric-instructions"),
    metricMcps: $("metric-mcps"),
    metricCards: Array.from(document.querySelectorAll("[data-metric-filter]")),
    installedFilters: $("installed-filters"),
    installedSearch: $("installed-search"),
    installedGrid: $("installed-grid"),

    // Explore
    githubInstallForm: $("github-install-form"),
    githubInstallInput: $("github-install-input"),
    btnGithubInstall: $("btn-github-install"),
    githubInstallFeedback: $("github-install-feedback"),
    exampleChips: Array.from(document.querySelectorAll("[data-fill-source]")),
    registryCountLabel: $("registry-count-label"),
    btnExploreUpdateRegistry: $("btn-explore-update-registry"),
    exploreFilters: $("explore-filters"),
    exploreSearch: $("explore-search"),
    exploreGrid: $("explore-grid"),

    // MCPs
    mcpsSubtitle: $("mcps-subtitle"),
    btnMcpsGoSync: $("btn-mcps-go-sync"),
    mcpsFilters: $("mcps-filters"),
    mcpsSearch: $("mcps-search"),
    mcpsGrid: $("mcps-grid"),

    // Detected Agents
    agentsSummary: $("agents-summary"),
    btnAgentsRescan: $("btn-agents-rescan"),
    btnSyncGlobal: $("btn-sync-global"),
    agentsFilters: $("agents-filters"),
    agentsSearch: $("agents-search"),
    agentsGrid: $("agents-grid"),
    agentsLogCount: $("agents-log-count"),
    btnCopyAgentsLog: $("btn-copy-agents-log"),
    btnClearAgentsLog: $("btn-clear-agents-log"),
    agentsLogBody: $("agents-log-body"),

    // Sync
    btnSyncClearSelection: $("btn-sync-clear-selection"),
    btnSyncAll: $("btn-sync-all"),
    syncFilters: $("sync-filters"),
    syncSearch: $("sync-search"),
    syncGrid: $("sync-grid"),
    syncLogCount: $("sync-log-count"),
    btnCopySyncLog: $("btn-copy-sync-log"),
    btnClearSyncLog: $("btn-clear-sync-log"),
    syncLogBody: $("sync-log-body"),

    // Drawer
    drawerBackdrop: $("drawer-backdrop"),
    inspectorDrawer: $("inspector-drawer"),
    drawerKindBadge: $("drawer-kind-badge"),
    drawerTitle: $("drawer-title"),
    drawerFilename: $("drawer-filename"),
    drawerToggleWrap: $("drawer-toggle-wrap"),
    drawerToggleSwitch: $("drawer-toggle-switch"),
    drawerModeSwitch: $("drawer-mode-switch"),
    btnDrawerCopy: $("btn-drawer-copy"),
    btnDrawerClose: $("btn-drawer-close"),
    drawerMeta: $("drawer-meta"),
    drawerBody: $("drawer-body"),

    // Toasts
    toastStack: $("toast-stack"),
  };

  // ------------------------------------------------------------------------
  // Utilities
  // ------------------------------------------------------------------------
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeKind(kind) {
    const k = String(kind || "").toLowerCase().trim();
    if (k === "mcp_server" || k === "mcp_servers" || k === "mcp") return "mcp";
    if (k === "skills") return "skill";
    if (k === "instructions") return "instruction";
    if (k === "plugins") return "plugin";
    return k || "skill";
  }

  function kindLabel(kind) {
    switch (normalizeKind(kind)) {
      case "skill":
        return "SKILL";
      case "instruction":
        return "INSTRUCTION";
      case "plugin":
        return "PLUGIN";
      case "mcp":
        return "MCP";
      default:
        return String(kind || "ITEM").toUpperCase();
    }
  }

  function itemKey(kind, id) {
    return `${normalizeKind(kind)}::${id}`;
  }

  function parseTags(rawTags) {
    if (Array.isArray(rawTags)) {
      return rawTags.map((t) => String(t).trim()).filter(Boolean);
    }
    if (typeof rawTags === "string") {
      return rawTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
    }
    return [];
  }

  function basename(pathStr) {
    if (!pathStr) return "";
    const normalized = String(pathStr).replace(/\\/g, "/").replace(/\/+$/, "");
    const parts = normalized.split("/");
    return parts[parts.length - 1] || normalized;
  }

  function formatTime(date = new Date()) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  function formatMcpCommand(item) {
    if (item.command) {
      const args = Array.isArray(item.args) ? item.args : [];
      return [item.command, ...args].join(" ");
    }
    if (item.url) {
      return item.url;
    }
    return "";
  }

  function isMcpRemote(item) {
    return Boolean(item.url && !item.command);
  }

  function findInstalledItem(kind, id) {
    const targetNorm = normalizeKind(kind);
    return (
      state.items.find(
        (it) => normalizeKind(it.kind) === targetNorm && it.id === id
      ) || null
    );
  }

  function findInstalledMatchForRegistry(entry) {
    const entryKind = normalizeKind(entry.kind);
    return (
      state.items.find((it) => {
        if (it.id === entry.id && normalizeKind(it.kind) === entryKind) {
          return true;
        }
        if (entry.source && it.source && it.source === entry.source) {
          return true;
        }
        return false;
      }) || null
    );
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } finally {
      document.body.removeChild(ta);
    }
  }

  // ------------------------------------------------------------------------
  // API Client
  // ------------------------------------------------------------------------
  async function apiRequest(path, options = {}) {
    const fetchOpts = {
      method: options.method || "GET",
      headers: {
        Accept: "application/json",
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    };

    let response;
    try {
      response = await fetch(path, fetchOpts);
    } catch (_networkErr) {
      showConnectionBanner("Unable to reach local Sweat Hub API. Make sure `sweat ui` is running.");
      throw new Error("Network error: local Sweat Hub server is unreachable.");
    }

    hideConnectionBanner();

    let payload;
    try {
      payload = await response.json();
    } catch (_jsonErr) {
      throw new Error(`Invalid JSON response (HTTP ${response.status}).`);
    }

    if (!response.ok || !payload || payload.ok === false) {
      const code = payload && payload.error && payload.error.code ? `[${payload.error.code}] ` : "";
      const msg =
        (payload && payload.error && payload.error.message) ||
        `Request failed with status ${response.status}`;
      const err = new Error(`${code}${msg}`);
      err.code = payload && payload.error ? payload.error.code : "HTTP_ERROR";
      err.rawMessage = (payload && payload.error && payload.error.message) || msg;
      throw err;
    }

    return payload.data;
  }

  function showConnectionBanner(message) {
    dom.connectionBannerText.textContent = message;
    dom.connectionBanner.hidden = false;
  }

  function hideConnectionBanner() {
    dom.connectionBanner.hidden = true;
  }

  // ------------------------------------------------------------------------
  // Toast Notifications
  // ------------------------------------------------------------------------
  function showToast({ title, detail = "", type = "info", duration = 4200 }) {
    const toast = document.createElement("div");
    toast.className = `toast is-${type}`;
    toast.setAttribute("role", type === "error" ? "alert" : "status");

    toast.innerHTML = `
      <span class="toast-indicator" aria-hidden="true"></span>
      <div class="toast-content">
        <div class="toast-title">${escapeHtml(title)}</div>
        ${detail ? `<div class="toast-detail">${escapeHtml(detail)}</div>` : ""}
      </div>
      <button type="button" class="toast-close" aria-label="Dismiss notification">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    `;

    let timer = null;
    const dismiss = () => {
      if (toast.dataset.dismissed) return;
      toast.dataset.dismissed = "1";
      clearTimeout(timer);
      toast.classList.add("is-leaving");
      setTimeout(() => toast.remove(), 160);
    };

    const scheduleDismiss = () => {
      if (duration > 0) {
        timer = setTimeout(dismiss, duration);
      }
    };

    toast.querySelector(".toast-close").addEventListener("click", dismiss);
    toast.addEventListener("mouseenter", () => clearTimeout(timer));
    toast.addEventListener("mouseleave", scheduleDismiss);

    dom.toastStack.appendChild(toast);
    scheduleDismiss();
  }

  // ------------------------------------------------------------------------
  // Lightweight Safe Markdown & JSON Renderers
  // ------------------------------------------------------------------------
  function renderSafeInlineMarkdown(escapedLine) {
    let out = escapedLine;

    // Protect inline code spans from emphasis/link replacements
    const slots = [];
    const stash = (fragment) => {
      const idx = slots.length;
      slots.push(fragment);
      return `\u0000SLOT${idx}\u0000`;
    };

    out = out.replace(/`([^`]+)`/g, (_m, code) => stash(`<code>${code}</code>`));

    // Protect safe http/https links so underscores/asterisks in URLs are untouched
    out = out.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      (_m, label, url) => {
        const formattedLabel = label
          .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
          .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
        return stash(
          `<a href="${url}" target="_blank" rel="noopener noreferrer">${formattedLabel}</a>`
        );
      }
    );

    // Bold & italic
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/__([^_]+)__/g, "<strong>$1</strong>");
    out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");

    // Restore protected slots
    out = out.replace(/\u0000SLOT(\d+)\u0000/g, (_m, idx) => slots[Number(idx)] || "");
    return out;
  }

  function renderMarkdown(markdownText) {
    let raw = String(markdownText || "").replace(/\r\n?/g, "\n");
    const html = [];

    // Render optional YAML frontmatter (common in SKILL.md / AGENTS.md)
    const fmMatch = raw.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
    if (fmMatch) {
      const fmLines = fmMatch[1].split("\n").filter((l) => l.trim() !== "");
      const rows = fmLines.map((l) => {
        const colonIdx = l.indexOf(":");
        if (colonIdx > 0) {
          const k = l.slice(0, colonIdx).trim();
          const v = l.slice(colonIdx + 1).trim();
          return `<div class="markdown-frontmatter-row"><span class="markdown-frontmatter-key">${escapeHtml(
            k
          )}:</span><span class="markdown-frontmatter-val">${escapeHtml(v)}</span></div>`;
        }
        return `<div class="markdown-frontmatter-row"><span class="markdown-frontmatter-val">${escapeHtml(
          l
        )}</span></div>`;
      });
      if (rows.length) {
        html.push(
          `<div class="markdown-frontmatter"><div class="markdown-frontmatter-label">Frontmatter</div>${rows.join(
            ""
          )}</div>`
        );
      }
      raw = raw.slice(fmMatch[0].length);
    }

    const lines = raw.split("\n");

    let i = 0;
    while (i < lines.length) {
      const line = lines[i];

      // Fenced code blocks
      const fenceMatch = line.match(/^```([a-zA-Z0-9_-]*)\s*$/);
      if (fenceMatch) {
        const lang = fenceMatch[1] || "";
        const codeLines = [];
        i += 1;
        while (i < lines.length && !lines[i].startsWith("```")) {
          codeLines.push(lines[i]);
          i += 1;
        }
        i += 1; // skip closing fence
        const langClass = lang ? ` class="language-${escapeHtml(lang)}"` : "";
        html.push(`<pre><code${langClass}>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        continue;
      }

      // Blank line
      if (line.trim() === "") {
        i += 1;
        continue;
      }

      // Horizontal rule
      if (/^(\s*[-*_]\s*){3,}$/.test(line)) {
        html.push("<hr>");
        i += 1;
        continue;
      }

      // Headings
      const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        html.push(`<h${level}>${renderSafeInlineMarkdown(escapeHtml(headingMatch[2].trim()))}</h${level}>`);
        i += 1;
        continue;
      }

      // Blockquote
      if (line.trimStart().startsWith("> ")) {
        const quoteLines = [];
        while (i < lines.length && lines[i].trimStart().startsWith(">")) {
          quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
          i += 1;
        }
        html.push(
          `<blockquote><p>${quoteLines
            .map((ql) => renderSafeInlineMarkdown(escapeHtml(ql)))
            .join("<br>")}</p></blockquote>`
        );
        continue;
      }

      // Markdown Table
      if (
        line.includes("|") &&
        i + 1 < lines.length &&
        /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
      ) {
        const parseRow = (r) =>
          r
            .trim()
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((c) => renderSafeInlineMarkdown(escapeHtml(c.trim())));
        const headers = parseRow(line);
        i += 2; // skip header and separator
        const rows = [];
        while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
          rows.push(parseRow(lines[i]));
          i += 1;
        }
        const thead = `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>`;
        const tbody = rows.length
          ? `<tbody>${rows
              .map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join("")}</tr>`)
              .join("")}</tbody>`
          : "";
        html.push(`<table>${thead}${tbody}</table>`);
        continue;
      }

      // Unordered list
      if (/^\s*[-*+]\s+/.test(line)) {
        const listItems = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          listItems.push(lines[i].replace(/^\s*[-*+]\s+/, ""));
          i += 1;
        }
        html.push(
          `<ul>${listItems
            .map((li) => `<li>${renderSafeInlineMarkdown(escapeHtml(li))}</li>`)
            .join("")}</ul>`
        );
        continue;
      }

      // Ordered list
      if (/^\s*\d+\.\s+/.test(line)) {
        const listItems = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          listItems.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
          i += 1;
        }
        html.push(
          `<ol>${listItems
            .map((li) => `<li>${renderSafeInlineMarkdown(escapeHtml(li))}</li>`)
            .join("")}</ol>`
        );
        continue;
      }

      // Paragraph
      const paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() !== "" &&
        !lines[i].startsWith("```") &&
        !/^#{1,4}\s+/.test(lines[i]) &&
        !/^\s*[-*+]\s+/.test(lines[i]) &&
        !/^\s*\d+\.\s+/.test(lines[i]) &&
        !lines[i].trimStart().startsWith("> ")
      ) {
        paraLines.push(lines[i]);
        i += 1;
      }
      html.push(
        `<p>${paraLines.map((pl) => renderSafeInlineMarkdown(escapeHtml(pl))).join(" ")}</p>`
      );
    }

    return html.join("\n");
  }

  function highlightJson(rawText) {
    let pretty = String(rawText || "");
    try {
      pretty = JSON.stringify(JSON.parse(pretty), null, 2);
    } catch (_err) {
      // Keep original string if not valid JSON
    }
    const escaped = escapeHtml(pretty);
    return escaped.replace(
      /(&quot;(?:\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\&]|&(?!quot;))*&quot;(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
      (match) => {
        if (match.startsWith("&quot;")) {
          if (match.endsWith(":")) {
            return `<span class="json-key">${match}</span>`;
          }
          return `<span class="json-str">${match}</span>`;
        }
        if (match === "true" || match === "false") {
          return `<span class="json-bool">${match}</span>`;
        }
        if (match === "null") {
          return `<span class="json-null">${match}</span>`;
        }
        return `<span class="json-num">${match}</span>`;
      }
    );
  }

  // ------------------------------------------------------------------------
  // Data Loading
  // ------------------------------------------------------------------------
  async function loadWorkspaceData(options = {}) {
    const showSkeleton = !state.itemsLoaded && !options.silent;
    if (showSkeleton) {
      renderInstalledSkeleton();
    }

    const [statusResult, itemsResult] = await Promise.allSettled([
      apiRequest("/api/status"),
      apiRequest("/api/items"),
    ]);

    if (statusResult.status === "fulfilled" && statusResult.value) {
      state.status = statusResult.value;
    }

    if (itemsResult.status === "fulfilled" && itemsResult.value) {
      state.items = Array.isArray(itemsResult.value.items) ? itemsResult.value.items : [];
      state.itemsLoaded = true;
    } else if (itemsResult.status === "rejected" && !options.silent) {
      showToast({
        title: "Failed to load installed items",
        detail: itemsResult.reason.rawMessage || itemsResult.reason.message,
        type: "error",
      });
    }

    renderStatusAndCounts();
    renderInstalledView();
    renderMcpsView();
    if (state.exploreLoaded) {
      renderExploreGrid();
    }
    syncDrawerToggleWithState();
  }

  async function loadExploreSearch(query) {
    const seq = ++exploreRequestSeq;
    state.exploreLoading = true;
    renderExploreGrid();

    try {
      const encoded = encodeURIComponent(query || "");
      const data = await apiRequest(`/api/search?q=${encoded}`);
      if (seq !== exploreRequestSeq) return;
      state.exploreItems = Array.isArray(data.items) ? data.items : [];
      state.exploreTotal =
        typeof data.total === "number" ? data.total : state.exploreItems.length;
      state.exploreLoaded = true;
      state.exploreLoading = false;

      if (!query) {
        dom.badgeExplore.textContent = String(state.exploreTotal);
      }
      renderExploreGrid();
    } catch (err) {
      if (seq !== exploreRequestSeq) return;
      state.exploreLoading = false;
      renderExploreGrid(err.rawMessage || err.message);
      showToast({
        title: "Registry search failed",
        detail: err.rawMessage || err.message,
        type: "error",
      });
    }
  }

  // ------------------------------------------------------------------------
  // Counts & Sidebar Status Rendering
  // ------------------------------------------------------------------------
  function computeCounts() {
    if (state.itemsLoaded) {
      let instructions = 0;
      let skills = 0;
      let plugins = 0;
      let mcp_servers = 0;
      let active = 0;
      for (const item of state.items) {
        const k = normalizeKind(item.kind);
        if (k === "instruction") instructions += 1;
        else if (k === "skill") skills += 1;
        else if (k === "plugin") plugins += 1;
        else if (k === "mcp") mcp_servers += 1;
        if (item.enabled) active += 1;
      }
      return {
        instructions,
        skills,
        plugins,
        mcp_servers,
        total: state.items.length,
        active,
      };
    }
    if (state.status && state.status.counts) {
      return state.status.counts;
    }
    return {
      instructions: 0,
      skills: 0,
      plugins: 0,
      mcp_servers: 0,
      total: 0,
      active: 0,
    };
  }

  function renderStatusAndCounts() {
    const counts = computeCounts();

    // Sidebar badges
    dom.badgeInstalled.textContent = String(counts.total);
    dom.badgeMcps.textContent = String(counts.mcp_servers);

    // Metric strip
    dom.metricTotal.textContent = String(counts.total);
    dom.metricActive.textContent = String(counts.active);
    dom.metricSkills.textContent = String(counts.skills);
    dom.metricInstructions.textContent = String(counts.instructions);
    dom.metricMcps.textContent = String(counts.mcp_servers);

    // Category filter pill counts
    const pillMap = {
      all: counts.total,
      skill: counts.skills,
      instruction: counts.instructions,
      plugin: counts.plugins,
      mcp: counts.mcp_servers,
    };
    Object.entries(pillMap).forEach(([kind, val]) => {
      const el = dom.installedFilters.querySelector(`[data-count-for="${kind}"]`);
      if (el) el.textContent = String(val);
    });

    // Status pill & headers
    if (state.status) {
      const manifestName = basename(state.status.manifest_path) || "sweat.yaml";
      dom.manifestFilename.textContent = manifestName;
      dom.manifestPill.title = `${state.status.manifest_path || "sweat.yaml"}${
        state.status.manifest_exists ? "" : " (not initialized)"
      }`;

      const projDir = state.status.project_dir || ".";
      dom.projectDirShort.textContent = basename(projDir) || projDir;
      dom.projectDirShort.title = projDir;

      if (state.status.version) {
        dom.sweatVersion.textContent = `v${String(state.status.version).replace(/^v/, "")}`;
      }

      if (state.status.fetcher_ready) {
        dom.fetcherDot.className = "status-dot is-live";
        dom.fetcherLabel.textContent = state.status.manifest_exists ? "Ready" : "No manifest";
        dom.fetcherIndicator.title = "sweat-fetcher ready";
      } else {
        dom.fetcherDot.className = "status-dot";
        dom.fetcherLabel.textContent = "Fetcher off";
        dom.fetcherIndicator.title = "sweat-fetcher not detected";
      }

      dom.installedSubtitle.textContent = state.status.manifest_exists
        ? `${state.status.manifest_path}  ·  ${counts.active} of ${counts.total} active`
        : `${state.status.manifest_path} (not initialized yet)`;

      const activeMcps = state.items.filter(
        (it) => normalizeKind(it.kind) === "mcp" && it.enabled
      ).length;
      dom.mcpsSubtitle.textContent =
        counts.mcp_servers > 0
          ? `${activeMcps} of ${counts.mcp_servers} MCP server${
              counts.mcp_servers === 1 ? "" : "s"
            } enabled in ${manifestName}.`
          : "Inspect stdio commands, remote endpoints, environment bindings, and toggle active targets.";
    }
  }

  // ------------------------------------------------------------------------
  // Installed View Rendering
  // ------------------------------------------------------------------------
  function renderInstalledSkeleton() {
    dom.installedGrid.innerHTML = Array.from({ length: 4 })
      .map(
        () => `
        <div class="skeleton-card" aria-hidden="true">
          <div class="skeleton-line w-40"></div>
          <div class="skeleton-line w-85"></div>
          <div class="skeleton-line w-65"></div>
        </div>
      `
      )
      .join("");
  }

  function getFilteredInstalledItems() {
    const needle = state.installedQuery.trim().toLowerCase();
    return state.items.filter((item) => {
      const normKind = normalizeKind(item.kind);
      if (state.installedFilter !== "all" && normKind !== state.installedFilter) {
        return false;
      }
      if (!needle) return true;
      const haystack = [
        item.id,
        normKind,
        item.source,
        item.git_ref,
        item.path,
        item.entrypoint,
        item.description,
        item.command,
        Array.isArray(item.args) ? item.args.join(" ") : "",
        item.url,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }

  function renderInstalledView() {
    if (!state.itemsLoaded) return;

    const filtered = getFilteredInstalledItems();
    if (state.items.length === 0) {
      dom.installedGrid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"></path>
              <path d="m3.3 7 8.7 5 8.7-5"></path>
              <path d="M12 22V12"></path>
            </svg>
          </div>
          <h3 class="empty-title">No packages configured yet</h3>
          <p class="empty-desc">Install a skill, instruction, or plugin directly from GitHub or browse the Sweat Hub registry cache.</p>
          <button type="button" class="btn btn-primary" data-empty-action="explore">Explore &amp; Install</button>
        </div>
      `;
      return;
    }

    if (filtered.length === 0) {
      dom.installedGrid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </div>
          <h3 class="empty-title">No matching items</h3>
          <p class="empty-desc">No installed items match the current category filter or search query.</p>
          <button type="button" class="btn btn-secondary" data-empty-action="clear-installed-filters">Clear Filters</button>
        </div>
      `;
      return;
    }

    dom.installedGrid.innerHTML = filtered.map(renderInstalledCard).join("");
  }

  function renderInstalledCard(item) {
    const normKind = normalizeKind(item.kind);
    const key = itemKey(item.kind, item.id);
    const isBusy = state.togglingKeys.has(key);
    const isMcp = normKind === "mcp";

    const sourceDisplay = isMcp
      ? formatMcpCommand(item) || "(no command or url)"
      : item.source || (item.path ? item.path : "(local item)");

    const secondaryPill = isMcp
      ? isMcpRemote(item)
        ? "URL"
        : "STDIO"
      : item.entrypoint || (item.git_ref ? `@${item.git_ref}` : "");

    const notFetchedPill =
      !isMcp && item.installed === false
        ? `<span class="meta-pill" title="Declared in manifest but not cached locally yet">manifest only</span>`
        : "";

    const envCount = isMcp && Array.isArray(item.env) ? item.env.length : 0;
    const envPill = envCount > 0 ? `<span class="meta-pill">${envCount} env</span>` : "";

    return `
      <article class="item-card ${item.enabled ? "" : "is-disabled"}" data-card-key="${escapeHtml(key)}">
        <div class="item-card-head">
          <div class="item-identity">
            <div class="item-title-row">
              <h3 class="item-name mono" title="${escapeHtml(item.id)}">${escapeHtml(item.id)}</h3>
              <span class="kind-badge">${escapeHtml(kindLabel(normKind))}</span>
              ${notFetchedPill}
              ${envPill}
            </div>
          </div>
          <button
            type="button"
            class="blood-switch"
            role="switch"
            aria-checked="${item.enabled ? "true" : "false"}"
            aria-busy="${isBusy ? "true" : "false"}"
            aria-label="Toggle ${escapeHtml(item.id)}"
            data-toggle-kind="${escapeHtml(item.kind)}"
            data-toggle-id="${escapeHtml(item.id)}"
            ${isBusy ? "disabled" : ""}
          >
            <span class="blood-switch-thumb"></span>
          </button>
        </div>

        <p class="item-card-desc ${item.description ? "" : "is-empty"}">
          ${escapeHtml(item.description || "No description provided.")}
        </p>

        <div class="item-source-row mono" title="${escapeHtml(sourceDisplay)}">
          ${secondaryPill ? `<span class="meta-pill">${escapeHtml(secondaryPill)}</span>` : ""}
          <span class="item-source-text">${escapeHtml(sourceDisplay)}</span>
        </div>

        <div class="item-card-foot">
          <span class="item-state-text ${item.enabled ? "is-active" : ""}">
            <span class="status-dot ${item.enabled ? "is-live" : ""}" aria-hidden="true"></span>
            ${item.enabled ? "Active" : "Disabled"}
          </span>
          <div class="item-actions">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              data-inspect-kind="${escapeHtml(item.kind)}"
              data-inspect-id="${escapeHtml(item.id)}"
            >
              <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
              <span>Inspect</span>
            </button>
          </div>
        </div>
      </article>
    `;
  }

  // ------------------------------------------------------------------------
  // Explore View Rendering
  // ------------------------------------------------------------------------
  function renderExploreGrid(errorMessage = "") {
    if (state.exploreLoading && !state.exploreLoaded) {
      dom.exploreGrid.innerHTML = Array.from({ length: 4 })
        .map(
          () => `
          <div class="skeleton-card" aria-hidden="true">
            <div class="skeleton-line w-40"></div>
            <div class="skeleton-line w-85"></div>
            <div class="skeleton-line w-65"></div>
          </div>
        `
        )
        .join("");
      return;
    }

    if (errorMessage) {
      dom.exploreGrid.innerHTML = `
        <div class="empty-state">
          <h3 class="empty-title">Unable to query registry cache</h3>
          <p class="empty-desc">${escapeHtml(errorMessage)}</p>
          <button type="button" class="btn btn-primary" data-empty-action="update-registry">Update Registry</button>
        </div>
      `;
      return;
    }

    const filtered = state.exploreItems.filter((entry) => {
      if (state.exploreFilter === "all") return true;
      return normalizeKind(entry.kind) === state.exploreFilter;
    });

    dom.registryCountLabel.textContent = state.exploreQuery.trim()
      ? `${filtered.length} match${filtered.length === 1 ? "" : "es"}`
      : `${state.exploreTotal} indexed`;

    if (state.exploreTotal === 0 && !state.exploreQuery.trim()) {
      dom.exploreGrid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon>
            </svg>
          </div>
          <h3 class="empty-title">Registry cache is empty</h3>
          <p class="empty-desc">Update the local registry index to search community skills, instructions, plugins, and MCP servers—or paste any GitHub slug above.</p>
          <button type="button" class="btn btn-primary" data-empty-action="update-registry">Update Registry</button>
        </div>
      `;
      return;
    }

    if (filtered.length === 0) {
      dom.exploreGrid.innerHTML = `
        <div class="empty-state">
          <h3 class="empty-title">No registry entries found</h3>
          <p class="empty-desc">Try a broader keyword, clear the category filter, or install directly via <span class="mono">github:owner/repo</span> above.</p>
          <button type="button" class="btn btn-secondary" data-empty-action="clear-explore-filters">Reset Search</button>
        </div>
      `;
      return;
    }

    dom.exploreGrid.innerHTML = filtered.map(renderExploreCard).join("");
  }

  function renderExploreCard(entry) {
    const normKind = normalizeKind(entry.kind);
    const installedMatch = findInstalledMatchForRegistry(entry);
    const installArg = entry.id || entry.source;
    const isInstalling = state.installingSources.has(installArg);
    const tags = parseTags(entry.tags).slice(0, 5);
    const title = entry.name || entry.id;
    const slugText = entry.source || `${entry.id}${entry.git_ref ? `@${entry.git_ref}` : ""}`;

    let actionHtml = "";
    if (installedMatch) {
      actionHtml = `
        <span class="installed-badge" title="Already in sweat.yaml">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          Installed
        </span>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          data-inspect-kind="${escapeHtml(installedMatch.kind)}"
          data-inspect-id="${escapeHtml(installedMatch.id)}"
        >Inspect</button>
      `;
    } else {
      actionHtml = `
        <button
          type="button"
          class="btn btn-primary btn-sm"
          data-registry-install="${escapeHtml(installArg)}"
          ${isInstalling ? "disabled" : ""}
        >
          ${isInstalling ? '<span class="btn-spinner" aria-hidden="true"></span><span>Installing...</span>' : "<span>Install</span>"}
        </button>
      `;
    }

    return `
      <article class="item-card">
        <div class="item-card-head">
          <div class="item-identity">
            <div class="item-title-row">
              <h3 class="item-name" title="${escapeHtml(title)}">${escapeHtml(title)}</h3>
              <span class="kind-badge">${escapeHtml(kindLabel(normKind))}</span>
            </div>
            <span class="item-id-sub mono">${escapeHtml(entry.id)}${entry.git_ref ? `@${escapeHtml(entry.git_ref)}` : ""}</span>
          </div>
        </div>

        <p class="item-card-desc ${entry.description ? "" : "is-empty"}">
          ${escapeHtml(entry.description || "No description provided.")}
        </p>

        <div class="item-source-row mono" title="${escapeHtml(slugText)}">
          <span class="item-source-text">${escapeHtml(slugText)}</span>
        </div>

        ${
          tags.length
            ? `<div class="item-tags">${tags
                .map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`)
                .join("")}</div>`
            : ""
        }

        <div class="item-card-foot">
          <span class="meta-pill">${escapeHtml(entry.entrypoint || entry.subpath || entry.path || normKind)}</span>
          <div class="item-actions">${actionHtml}</div>
        </div>
      </article>
    `;
  }

  // ------------------------------------------------------------------------
  // Dedicated MCPs View Rendering
  // ------------------------------------------------------------------------
  function renderMcpsView() {
    if (!state.itemsLoaded) return;

    const allMcps = state.items.filter((it) => normalizeKind(it.kind) === "mcp");
    const needle = state.mcpsQuery.trim().toLowerCase();

    if (allMcps.length === 0) {
      dom.mcpsGrid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="3" width="20" height="7" rx="1.5"></rect>
              <rect x="2" y="14" width="20" height="7" rx="1.5"></rect>
              <line x1="6" y1="6.5" x2="6.01" y2="6.5"></line>
              <line x1="6" y1="17.5" x2="6.01" y2="17.5"></line>
            </svg>
          </div>
          <h3 class="empty-title">No MCP servers declared</h3>
          <p class="empty-desc">Add stdio or remote HTTP/SSE servers under <span class="mono">mcp_servers:</span> in <span class="mono">sweat.yaml</span> to manage and sync them across all 12 supported coding agents.</p>
          <pre class="empty-snippet mono">mcp_servers:
  - id: filesystem
    command: npx
    args: ["-y", "@modelcontextprotocol/server-filesystem", "."]
    enabled: true</pre>
        </div>
      `;
      return;
    }

    const filtered = allMcps.filter((mcp) => {
      const remote = isMcpRemote(mcp);
      if (state.mcpsFilter === "active" && !mcp.enabled) return false;
      if (state.mcpsFilter === "inactive" && mcp.enabled) return false;
      if (state.mcpsFilter === "stdio" && remote) return false;
      if (state.mcpsFilter === "url" && !remote) return false;
      if (!needle) return true;
      const envStr = Array.isArray(mcp.env)
        ? mcp.env.map((e) => `${e.key}=${e.value}`).join(" ")
        : "";
      const hay = [mcp.id, mcp.description, mcp.command, ...(mcp.args || []), mcp.url, envStr]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });

    if (filtered.length === 0) {
      dom.mcpsGrid.innerHTML = `
        <div class="empty-state">
          <h3 class="empty-title">No matching MCP servers</h3>
          <p class="empty-desc">Adjust your transport filter or search query.</p>
          <button type="button" class="btn btn-secondary" data-empty-action="clear-mcps-filters">Reset Filters</button>
        </div>
      `;
      return;
    }

    dom.mcpsGrid.innerHTML = filtered.map(renderMcpCard).join("");
  }

  function renderMcpCard(mcp) {
    const key = itemKey(mcp.kind, mcp.id);
    const isBusy = state.togglingKeys.has(key);
    const remote = isMcpRemote(mcp);
    const transportLabel = remote ? "REMOTE URL" : "STDIO";
    const cmdLine = formatMcpCommand(mcp) || "(unconfigured)";
    const envVars = Array.isArray(mcp.env) ? mcp.env : [];

    const envHtml = envVars.length
      ? `
        <div class="mcp-env-list mono">
          ${envVars
            .map(
              (ev) => `
            <div class="mcp-env-row">
              <span class="mcp-env-key">${escapeHtml(ev.key)}</span>
              <span class="mcp-env-eq">=</span>
              <span class="mcp-env-val" title="${escapeHtml(ev.value)}">${escapeHtml(ev.value)}</span>
            </div>
          `
            )
            .join("")}
        </div>
      `
      : "";

    return `
      <article class="mcp-card ${mcp.enabled ? "" : "is-disabled"}">
        <div class="item-card-head">
          <div class="item-identity">
            <div class="item-title-row">
              <h3 class="item-name mono">${escapeHtml(mcp.id)}</h3>
              <span class="kind-badge">${transportLabel}</span>
            </div>
          </div>
          <button
            type="button"
            class="blood-switch"
            role="switch"
            aria-checked="${mcp.enabled ? "true" : "false"}"
            aria-busy="${isBusy ? "true" : "false"}"
            aria-label="Toggle MCP server ${escapeHtml(mcp.id)}"
            data-toggle-kind="${escapeHtml(mcp.kind)}"
            data-toggle-id="${escapeHtml(mcp.id)}"
            ${isBusy ? "disabled" : ""}
          >
            <span class="blood-switch-thumb"></span>
          </button>
        </div>

        <p class="item-card-desc ${mcp.description ? "" : "is-empty"}">
          ${escapeHtml(mcp.description || "No description provided.")}
        </p>

        <div class="mcp-preview mono">
          <div class="mcp-cmd-row">
            <p class="mcp-cmd-code">
              <span class="mcp-cmd-prompt">${remote ? "URL" : "$"}</span>${escapeHtml(cmdLine)}
            </p>
            <button
              type="button"
              class="icon-btn"
              title="Copy ${remote ? "URL" : "command"}"
              aria-label="Copy ${escapeHtml(mcp.id)} ${remote ? "URL" : "command"}"
              data-copy-text="${escapeHtml(cmdLine)}"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect>
                <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path>
              </svg>
            </button>
          </div>
          ${envHtml}
        </div>

        <div class="item-card-foot">
          <span class="item-state-text ${mcp.enabled ? "is-active" : ""}">
            <span class="status-dot ${mcp.enabled ? "is-live" : ""}" aria-hidden="true"></span>
            ${mcp.enabled ? "Synced when active" : "Disabled"}
          </span>
          <div class="item-actions">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              data-inspect-kind="${escapeHtml(mcp.kind)}"
              data-inspect-id="${escapeHtml(mcp.id)}"
            >
              <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="16 18 22 12 16 6"></polyline>
                <polyline points="8 6 2 12 8 18"></polyline>
              </svg>
              <span>Inspect JSON</span>
            </button>
          </div>
        </div>
      </article>
    `;
  }

  // ------------------------------------------------------------------------
  // Toggle Action (Optimistic with Rollback)
  // ------------------------------------------------------------------------
  async function handleToggle(kind, id) {
    const item = findInstalledItem(kind, id);
    if (!item) return;

    const key = itemKey(kind, id);
    if (state.togglingKeys.has(key)) return;

    const previousEnabled = Boolean(item.enabled);
    const nextEnabled = !previousEnabled;

    // Optimistic update
    state.togglingKeys.add(key);
    item.enabled = nextEnabled;
    renderStatusAndCounts();
    renderInstalledView();
    renderMcpsView();
    syncDrawerToggleWithState();

    try {
      const data = await apiRequest("/api/toggle", {
        method: "POST",
        body: {
          kind: item.kind,
          id: item.id,
          enabled: nextEnabled,
        },
      });
      item.enabled = typeof data.enabled === "boolean" ? data.enabled : nextEnabled;
      showToast({
        title: `${item.enabled ? "Enabled" : "Disabled"} ${item.id}`,
        detail: "Persisted to sweat.yaml",
        type: "success",
        duration: 2800,
      });
    } catch (err) {
      // Rollback on failure
      item.enabled = previousEnabled;
      showToast({
        title: `Failed to toggle ${item.id}`,
        detail: err.rawMessage || err.message,
        type: "error",
      });
    } finally {
      state.togglingKeys.delete(key);
      renderStatusAndCounts();
      renderInstalledView();
      renderMcpsView();
      syncDrawerToggleWithState();
    }
  }

  // ------------------------------------------------------------------------
  // Install Action (Direct GitHub Bar & Explore 1-Click)
  // ------------------------------------------------------------------------
  async function installPackage(rawSource, options = {}) {
    const source = String(rawSource || "").trim();
    if (!source) return false;

    if (state.installingSources.has(source)) return false;
    state.installingSources.add(source);

    if (options.fromDirectBar) {
      setButtonLoading(dom.btnGithubInstall, true, "Installing...");
      dom.githubInstallInput.disabled = true;
      dom.githubInstallFeedback.hidden = true;
    } else {
      renderExploreGrid();
    }

    try {
      const data = await apiRequest("/api/add", {
        method: "POST",
        body: { source },
      });

      const fileCount = typeof data.file_count === "number" ? data.file_count : 1;
      const summary = `${data.id || source} (${data.kind || "package"}, ${fileCount} file${
        fileCount === 1 ? "" : "s"
      })`;

      showToast({
        title: `Installed ${data.id || source}`,
        detail: `${fileCount} file${fileCount === 1 ? "" : "s"} saved${
          data.git_ref ? ` @ ${data.git_ref}` : ""
        }`,
        type: "success",
      });

      if (options.fromDirectBar) {
        dom.githubInstallInput.value = "";
        dom.githubInstallFeedback.className = "install-feedback mono is-success";
        dom.githubInstallFeedback.textContent = `✓ Installed ${summary}${
          data.dest_dir ? ` -> ${data.dest_dir}` : ""
        }`;
        dom.githubInstallFeedback.hidden = false;
      }

      await loadWorkspaceData({ silent: true });
      return true;
    } catch (err) {
      const msg = err.rawMessage || err.message;
      showToast({
        title: `Install failed: ${source}`,
        detail: msg,
        type: "error",
        duration: 5500,
      });

      if (options.fromDirectBar) {
        dom.githubInstallFeedback.className = "install-feedback mono is-error";
        dom.githubInstallFeedback.textContent = `✗ ${msg}`;
        dom.githubInstallFeedback.hidden = false;
      }
      return false;
    } finally {
      state.installingSources.delete(source);
      if (options.fromDirectBar) {
        setButtonLoading(dom.btnGithubInstall, false, "Install");
        dom.githubInstallInput.disabled = false;
      }
      renderExploreGrid();
    }
  }

  // ------------------------------------------------------------------------
  // Update Registry Action
  // ------------------------------------------------------------------------
  async function handleUpdateRegistry() {
    if (state.updatingRegistry) return;
    state.updatingRegistry = true;
    setRegistryButtonsSpinning(true);

    try {
      const data = await apiRequest("/api/update", {
        method: "POST",
        body: {},
      });

      if (data && data.not_modified) {
        showToast({
          title: "Registry is up to date",
          detail: data.source_url || "No changes since last sync (304).",
          type: "info",
        });
      } else {
        const count = typeof data.indexed_count === "number" ? data.indexed_count : 0;
        showToast({
          title: "Registry updated",
          detail: `${count} package${count === 1 ? "" : "s"} indexed from ${
            data.source_url || "registry"
          }`,
          type: "success",
        });
      }

      // Always refresh cached registry results and Explore badge after update
      await loadExploreSearch(state.exploreQuery);
    } catch (err) {
      showToast({
        title: "Registry update failed",
        detail: err.rawMessage || err.message,
        type: "error",
        duration: 5500,
      });
    } finally {
      state.updatingRegistry = false;
      setRegistryButtonsSpinning(false);
    }
  }

  function setRegistryButtonsSpinning(isSpinning) {
    [dom.btnUpdateRegistry, dom.btnExploreUpdateRegistry].forEach((btn) => {
      if (!btn) return;
      btn.disabled = isSpinning;
      const icon = btn.querySelector(".spin-target");
      const label = btn.querySelector(".btn-label");
      if (icon) icon.classList.toggle("is-spinning", isSpinning);
      if (label) {
        if (btn === dom.btnUpdateRegistry) {
          label.textContent = isSpinning ? "Updating..." : "Update Registry";
        } else {
          label.textContent = isSpinning ? "Updating..." : "Update Index";
        }
      }
    });
  }

  // ------------------------------------------------------------------------
  // Detected Agents View, 1-Click Import & Sync Global
  // ------------------------------------------------------------------------
  function syncAgentsHeaderButtons() {
    if (dom.btnAgentsRescan) {
      dom.btnAgentsRescan.disabled =
        state.agentsLoading || state.syncGlobalRunning || state.agentsImporting.size > 0;
      const icon = dom.btnAgentsRescan.querySelector(".spin-target");
      const label = dom.btnAgentsRescan.querySelector(".btn-label");
      if (icon) icon.classList.toggle("is-spinning", state.agentsLoading);
      if (label) label.textContent = state.agentsLoading ? "Scanning..." : "Rescan";
    }

    if (dom.btnSyncGlobal && !state.syncGlobalRunning) {
      dom.btnSyncGlobal.disabled = state.agentsImporting.size > 0;
    }
  }

  function normalizeDetectedAgent(raw) {
    const target = String((raw && raw.target) || "").trim();
    const provider = SYNC_PROVIDERS.find((p) => p.id === target);
    const detected = Boolean(raw && raw.detected);
    const rawScope = String((raw && raw.scope) || (detected ? "project" : "none"))
      .toLowerCase()
      .trim();
    const scope = ["project", "global", "both", "none"].includes(rawScope)
      ? rawScope
      : detected
        ? "project"
        : "none";
    const skillsCount =
      raw && typeof raw.skills_count === "number" ? raw.skills_count : 0;
    const mcpsCount =
      raw && typeof raw.mcps_count === "number"
        ? raw.mcps_count
        : raw && typeof raw.mcp_count === "number"
          ? raw.mcp_count
          : 0;
    const paths = Array.isArray(raw && raw.paths)
      ? raw.paths.map((p) => String(p)).filter(Boolean)
      : Array.isArray(raw && raw.roots)
        ? raw.roots.map((p) => String(p)).filter(Boolean)
        : [];
    const name =
      (raw && raw.name) || (provider && provider.name) || target || "Unknown";
    const monogram =
      (provider && provider.monogram) ||
      target.slice(0, 2).toUpperCase() ||
      "AG";

    return {
      target,
      name,
      monogram,
      detected,
      scope,
      skills_count: skillsCount,
      mcps_count: mcpsCount,
      instructions_found: Boolean(raw && raw.instructions_found),
      paths,
    };
  }

  async function loadDetectedAgents(options = {}) {
    const seq = ++detectRequestSeq;
    state.agentsLoading = true;
    state.agentsError = null;
    syncAgentsHeaderButtons();

    if (!state.agentsLoaded && !options.silent) {
      renderAgentsView();
    }

    try {
      const data = await apiRequest("/api/detect");
      if (seq !== detectRequestSeq) return;

      const rawAgents = Array.isArray(data && data.agents) ? data.agents : [];
      const normalized = rawAgents.map(normalizeDetectedAgent);
      const totalTargets =
        data && typeof data.total_targets === "number"
          ? data.total_targets
          : normalized.length || SYNC_PROVIDERS.length;
      const detectedCount =
        data && typeof data.detected_count === "number"
          ? data.detected_count
          : normalized.filter((a) => a.detected).length;

      state.agents = normalized;
      state.agentsTotalTargets = totalTargets;
      state.agentsDetectedCount = detectedCount;
      state.agentsLoaded = true;
      state.agentsError = null;

      if (options.announceToast) {
        showToast({
          title: "Agent scan complete",
          detail: `${detectedCount} of ${totalTargets} agent${
            totalTargets === 1 ? "" : "s"
          } detected on this machine.`,
          type: "info",
          duration: 3000,
        });
      }
    } catch (err) {
      if (seq !== detectRequestSeq) return;
      const msg = err.rawMessage || err.message;
      state.agentsError = msg;
      if (!options.silent) {
        showToast({
          title: "Failed to detect agents",
          detail: msg,
          type: "error",
        });
      }
    } finally {
      if (seq === detectRequestSeq) {
        state.agentsLoading = false;
        syncAgentsHeaderButtons();
        renderAgentsView();
      }
    }
  }

  function updateAgentsBadgeAndCounts() {
    const total = state.agentsTotalTargets || 12;
    const detected = state.agentsDetectedCount || 0;
    const notFound = Math.max(0, total - detected);

    if (dom.badgeAgents) {
      dom.badgeAgents.textContent = state.agentsLoaded
        ? `${detected}/${total}`
        : `—/${total}`;
    }

    if (dom.agentsSummary) {
      if (state.agentsLoading && !state.agentsLoaded) {
        dom.agentsSummary.textContent = `Scanning ${total} supported coding agents on this machine...`;
      } else if (state.agentsError && !state.agentsLoaded) {
        dom.agentsSummary.textContent = "Unable to scan agents. Check local Sweat Hub API connection.";
      } else {
        dom.agentsSummary.textContent = `${detected} of ${total} agent${
          total === 1 ? "" : "s"
        } detected on this machine`;
      }
    }

    if (dom.agentsFilters) {
      const countMap = {
        all: total,
        detected,
        "not-found": notFound,
      };
      Object.entries(countMap).forEach(([key, val]) => {
        const el = dom.agentsFilters.querySelector(`[data-agents-count="${key}"]`);
        if (el) el.textContent = String(val);
      });
    }
  }

  function getFilteredDetectedAgents() {
    const needle = state.agentsQuery.trim().toLowerCase();
    const list = state.agents.filter((agent) => {
      if (state.agentsFilter === "detected" && !agent.detected) return false;
      if (state.agentsFilter === "not-found" && agent.detected) return false;
      if (!needle) return true;
      const hay = [
        agent.target,
        agent.name,
        agent.scope,
        agent.detected ? "detected" : "not detected",
        agent.instructions_found ? "instructions" : "",
        ...agent.paths,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });

    // Place detected agents first while preserving backend ordering within each group
    return [
      ...list.filter((a) => a.detected),
      ...list.filter((a) => !a.detected),
    ];
  }

  function setAgentsFilter(filter) {
    state.agentsFilter = filter;
    if (dom.agentsFilters) {
      dom.agentsFilters.querySelectorAll(".filter-pill").forEach((pill) => {
        const active = pill.dataset.agentsFilter === filter;
        pill.classList.toggle("is-active", active);
        pill.setAttribute("aria-selected", active ? "true" : "false");
      });
    }
    renderAgentsView();
  }

  function renderAgentCard(agent) {
    const isImporting = state.agentsImporting.has(agent.target);
    const importStatus = state.agentsImportStatus[agent.target] || null;

    const skillsText = `${agent.skills_count} skill${agent.skills_count === 1 ? "" : "s"}`;
    const mcpsText = `${agent.mcps_count} MCP${agent.mcps_count === 1 ? "" : "s"}`;

    const statusPillHtml = agent.detected
      ? `<span class="agent-status-pill is-detected"><span class="agent-status-dot" aria-hidden="true"></span><span>Detected</span></span>`
      : `<span class="agent-status-pill"><span class="agent-status-dot" aria-hidden="true"></span><span>Not detected</span></span>`;

    const scopeChipHtml =
      agent.scope && agent.scope !== "none"
        ? `<span class="scope-chip mono is-${escapeHtml(agent.scope)}" title="Detected configuration scope: ${escapeHtml(agent.scope)}">${escapeHtml(agent.scope)}</span>`
        : "";

    const instructionsBadgeHtml = agent.instructions_found
      ? `<span class="instructions-badge mono" title="Instructions file detected">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          <span>Instructions</span>
        </span>`
      : agent.detected
        ? `<span class="instructions-badge is-absent mono" title="No instructions file detected">No instructions</span>`
        : "";

    const pathsHtml = agent.paths.length
      ? `<ul class="agent-paths-list mono">${agent.paths
          .map(
            (p) => `
          <li class="agent-path-item">
            <span class="agent-path-text" title="${escapeHtml(p)}">${escapeHtml(p)}</span>
            <button
              type="button"
              class="agent-path-copy"
              title="Copy path"
              aria-label="Copy path ${escapeHtml(p)}"
              data-copy-text="${escapeHtml(p)}"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect>
                <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path>
              </svg>
            </button>
          </li>
        `
          )
          .join("")}</ul>`
      : `<div class="agent-paths-empty mono">${
          agent.detected
            ? "Detected with no explicit config paths reported."
            : "No local or global config paths found."
        }</div>`;

    let footMetaHtml = `<span class="agent-foot-meta mono">${
      agent.detected ? "Ready to import into Sweat" : "Install agent to enable import"
    }</span>`;
    if (importStatus && importStatus.state === "imported") {
      footMetaHtml = `<span class="agent-foot-meta is-imported mono" title="${escapeHtml(
        importStatus.summary
      )}">Imported ${escapeHtml(importStatus.time)}</span>`;
    } else if (importStatus && importStatus.state === "error") {
      footMetaHtml = `<span class="agent-foot-meta is-error mono" title="${escapeHtml(
        importStatus.error
      )}">Import failed</span>`;
    }

    const importBtnClass = agent.detected ? "btn btn-primary btn-sm" : "btn btn-ghost btn-sm";
    const importDisabled = !agent.detected || isImporting || state.syncGlobalRunning;

    return `
      <article class="agent-card ${agent.detected ? "is-detected" : "is-undetected"}" data-agent-card="${escapeHtml(agent.target)}">
        <div class="agent-card-head">
          <div class="sync-agent-identity">
            <div class="sync-agent-badge mono" aria-hidden="true">${escapeHtml(agent.monogram)}</div>
            <div class="sync-agent-titles">
              <h2 class="sync-agent-name" title="${escapeHtml(agent.name)}">${escapeHtml(agent.name)}</h2>
              <div class="sync-agent-meta-row">
                <span class="sync-agent-tag mono">${escapeHtml(agent.target)}</span>
                ${scopeChipHtml}
              </div>
            </div>
          </div>
          ${statusPillHtml}
        </div>

        <div class="agent-meta-strip">
          <div class="agent-counts-row mono ${agent.detected ? "" : "is-muted"}">
            <span>${escapeHtml(skillsText)}</span>
            <span class="agent-count-sep" aria-hidden="true">·</span>
            <span>${escapeHtml(mcpsText)}</span>
          </div>
          <div class="agent-chips-row">
            ${instructionsBadgeHtml}
          </div>
        </div>

        <div class="agent-paths-box">
          ${pathsHtml}
        </div>

        <div class="agent-card-foot">
          ${footMetaHtml}
          <button
            type="button"
            class="${importBtnClass}"
            data-import-target="${escapeHtml(agent.target)}"
            ${importDisabled ? "disabled" : ""}
            title="${
              agent.detected
                ? `Import skills and MCPs from ${escapeHtml(agent.name)}`
                : `${escapeHtml(agent.name)} was not detected on this machine`
            }"
          >
            <span class="btn-spinner" aria-hidden="true" ${isImporting ? "" : "hidden"}></span>
            <svg class="btn-icon import-default-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${isImporting ? "hidden" : ""}>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            <span class="btn-label">${isImporting ? "Importing..." : "Import"}</span>
          </button>
        </div>
      </article>
    `;
  }

  function renderAgentsView() {
    updateAgentsBadgeAndCounts();
    syncAgentsHeaderButtons();
    if (!dom.agentsGrid) return;

    if (!state.agentsLoaded && !state.agentsError) {
      dom.agentsGrid.innerHTML = Array.from({ length: 4 })
        .map(
          () => `
          <div class="skeleton-card" aria-hidden="true">
            <div class="skeleton-line w-40"></div>
            <div class="skeleton-line w-85"></div>
            <div class="skeleton-line w-65"></div>
          </div>
        `
        )
        .join("");
      return;
    }

    if (state.agentsError && !state.agentsLoaded) {
      dom.agentsGrid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="9"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
          </div>
          <h3 class="empty-title">Agent detection failed</h3>
          <p class="empty-desc">${escapeHtml(state.agentsError)}</p>
          <button type="button" class="btn btn-primary" data-empty-action="rescan-agents">Retry Scan</button>
        </div>
      `;
      return;
    }

    const filtered = getFilteredDetectedAgents();
    if (filtered.length === 0) {
      const isNoDetected =
        state.agentsFilter === "detected" && !state.agentsQuery.trim();
      dom.agentsGrid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </div>
          <h3 class="empty-title">${
            isNoDetected ? "No agents detected yet" : "No matching agents"
          }</h3>
          <p class="empty-desc">${
            isNoDetected
              ? "None of the 12 supported coding agents were found in local project or global home directories."
              : "No coding agent matches the current filter or search query."
          }</p>
          <button type="button" class="btn btn-secondary" data-empty-action="clear-agents-filters">${
            isNoDetected ? "Show All Agents" : "Reset Filters"
          }</button>
        </div>
      `;
      return;
    }

    dom.agentsGrid.innerHTML = filtered.map(renderAgentCard).join("");
  }

  async function runImportAgent(target) {
    if (!target || state.agentsImporting.has(target) || state.syncGlobalRunning) {
      return false;
    }

    const agent = state.agents.find((a) => a.target === target);
    const displayName = (agent && agent.name) || target;

    state.agentsImporting.add(target);
    renderAgentsView();

    try {
      const data = await apiRequest("/api/import", {
        method: "POST",
        body: { target },
      });

      const skillsImported =
        data && typeof data.skills_imported === "number" ? data.skills_imported : 0;
      const mcpsImported =
        data && typeof data.mcps_imported === "number" ? data.mcps_imported : 0;
      const syncedTargets = Array.isArray(data && data.synced_targets)
        ? data.synced_targets
        : [];
      const filesWritten = Array.isArray(data && data.files_written)
        ? data.files_written
        : [];
      const sourceTarget = (data && data.source_target) || target;
      const timeStr = formatTime();

      const summaryParts = [
        `${skillsImported} skill${skillsImported === 1 ? "" : "s"} imported`,
        `${mcpsImported} MCP${mcpsImported === 1 ? "" : "s"} imported`,
      ];
      if (syncedTargets.length > 0) {
        summaryParts.push(`synced ${syncedTargets.join(", ")}`);
      }
      const summary = summaryParts.join(" · ");

      state.agentsImportStatus[target] = {
        state: "imported",
        time: timeStr,
        summary,
      };

      state.agentsLog.unshift({
        time: timeStr,
        cmd: `sweat import ${sourceTarget}`,
        ok: true,
        summary,
        files: filesWritten,
      });
      renderAgentsLog();

      showToast({
        title: `Imported ${displayName}`,
        detail: `${skillsImported} skill${skillsImported === 1 ? "" : "s"}, ${mcpsImported} MCP${
          mcpsImported === 1 ? "" : "s"
        }${filesWritten.length ? ` · ${filesWritten.length} file${filesWritten.length === 1 ? "" : "s"} written` : ""}`,
        type: "success",
      });

      await Promise.allSettled([
        loadWorkspaceData({ silent: true }),
        loadDetectedAgents({ silent: true }),
      ]);
      return true;
    } catch (err) {
      const timeStr = formatTime();
      const msg = err.rawMessage || err.message;
      state.agentsImportStatus[target] = {
        state: "error",
        time: timeStr,
        error: msg,
      };
      state.agentsLog.unshift({
        time: timeStr,
        cmd: `sweat import ${target}`,
        ok: false,
        error: msg,
        files: [],
      });
      renderAgentsLog();

      showToast({
        title: `Import failed for ${displayName}`,
        detail: msg,
        type: "error",
        duration: 5500,
      });
      return false;
    } finally {
      state.agentsImporting.delete(target);
      renderAgentsView();
    }
  }

  async function runSyncGlobal() {
    if (state.syncGlobalRunning || state.agentsImporting.size > 0) return false;
    state.syncGlobalRunning = true;
    setButtonLoading(dom.btnSyncGlobal, true, "Syncing Global...");
    renderAgentsView();

    try {
      const data = await apiRequest("/api/sync/global", {
        method: "POST",
        body: {},
      });

      const results = Array.isArray(data && data.results) ? data.results : [];
      const syncedCount =
        data && typeof data.synced_count === "number"
          ? data.synced_count
          : results.length;
      const allFiles = [];
      let totalSkills = 0;
      let totalMcps = 0;

      for (const r of results) {
        totalSkills += typeof r.skills_synced === "number" ? r.skills_synced : 0;
        totalMcps +=
          typeof r.mcp_servers_synced === "number" ? r.mcp_servers_synced : 0;
        if (Array.isArray(r.files_written)) {
          for (const f of r.files_written) {
            allFiles.push(`[${r.target || "global"}] ${f}`);
          }
        }
      }

      const timeStr = formatTime();
      const summary = `${syncedCount} target${syncedCount === 1 ? "" : "s"} · ${allFiles.length} file${
        allFiles.length === 1 ? "" : "s"
      } · ${totalSkills} skills · ${totalMcps} mcps`;

      state.agentsLog.unshift({
        time: timeStr,
        cmd: "sweat sync --global",
        ok: true,
        summary,
        files: allFiles,
      });
      renderAgentsLog();

      showToast({
        title: `Synced ${syncedCount} agent${syncedCount === 1 ? "" : "s"} globally`,
        detail:
          allFiles.length > 0
            ? `Wrote ${allFiles.length} file${allFiles.length === 1 ? "" : "s"} across machine-level configs.`
            : "Global agent configurations are up to date.",
        type: "success",
        duration: 4500,
      });

      await loadDetectedAgents({ silent: true });
      return true;
    } catch (err) {
      const timeStr = formatTime();
      const msg = err.rawMessage || err.message;
      state.agentsLog.unshift({
        time: timeStr,
        cmd: "sweat sync --global",
        ok: false,
        error: msg,
        files: [],
      });
      renderAgentsLog();

      showToast({
        title: "Global sync failed",
        detail: msg,
        type: "error",
        duration: 5500,
      });
      return false;
    } finally {
      state.syncGlobalRunning = false;
      setButtonLoading(dom.btnSyncGlobal, false, "Sync Global");
      renderAgentsView();
    }
  }

  function renderAgentsLog() {
    if (!dom.agentsLogCount || !dom.agentsLogBody) return;
    const count = state.agentsLog.length;
    dom.agentsLogCount.textContent = `${count} run${count === 1 ? "" : "s"}`;

    if (count === 0) {
      dom.agentsLogBody.innerHTML = `
        <div class="terminal-empty">
          <span class="term-prompt">$</span> Ready. Import a detected agent or run Sync Global to inspect imported counts and written files.
        </div>
      `;
      return;
    }

    dom.agentsLogBody.innerHTML = state.agentsLog
      .map((entry) => {
        if (!entry.ok) {
          return `
            <div class="log-entry">
              <div class="log-head">
                <span class="log-time">[${escapeHtml(entry.time)}]</span>
                <span class="log-cmd">${escapeHtml(entry.cmd)}</span>
                <span class="log-error">ERR ${escapeHtml(entry.error)}</span>
              </div>
            </div>
          `;
        }

        const filesHtml = entry.files.length
          ? `<ul class="log-files">${entry.files
              .map(
                (f) =>
                  `<li class="log-file-item"><span class="log-file-plus">+</span>${escapeHtml(f)}</li>`
              )
              .join("")}</ul>`
          : `<ul class="log-files"><li class="log-file-item"><span class="log-time">(no files written)</span></li></ul>`;

        return `
          <div class="log-entry">
            <div class="log-head">
              <span class="log-time">[${escapeHtml(entry.time)}]</span>
              <span class="log-cmd">${escapeHtml(entry.cmd)}</span>
              <span class="log-summary">— ${escapeHtml(entry.summary)}</span>
            </div>
            ${filesHtml}
          </div>
        `;
      })
      .join("");
  }

  function formatAgentsLogPlaintext() {
    return state.agentsLog
      .map((entry) => {
        if (!entry.ok) {
          return `[${entry.time}] ${entry.cmd} — ERR ${entry.error}`;
        }
        const header = `[${entry.time}] ${entry.cmd} — ${entry.summary}`;
        const lines = entry.files.map((f) => `  + ${f}`);
        return [header, ...lines].join("\n");
      })
      .join("\n\n");
  }

  // ------------------------------------------------------------------------
  // Sync Panel Rendering, Actions & Activity Log
  // ------------------------------------------------------------------------
  function setButtonLoading(btn, loading, labelText) {
    if (!btn) return;
    btn.disabled = loading;
    const spinner = btn.querySelector(".btn-spinner");
    const defaultIcon = btn.querySelector(".install-default-icon, .sync-default-icon");
    const label = btn.querySelector(".btn-label");
    if (spinner) spinner.hidden = !loading;
    if (defaultIcon) defaultIcon.hidden = loading;
    if (label && labelText) label.textContent = labelText;
  }

  function getFilteredSyncProviders() {
    const needle = state.syncQuery.trim().toLowerCase();
    return SYNC_PROVIDERS.filter((provider) => {
      if (state.syncCategory !== "all" && provider.category !== state.syncCategory) {
        return false;
      }
      if (!needle) return true;
      const hay = [
        provider.id,
        provider.name,
        provider.category,
        provider.categoryLabel,
        provider.instructions,
        provider.skills,
        provider.mcps,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });
  }

  function updateSyncCountsAndBatchControls() {
    if (dom.badgeSync) {
      dom.badgeSync.textContent = String(SYNC_PROVIDERS.length);
    }

    const counts = { all: SYNC_PROVIDERS.length, cli: 0, ide: 0, agent: 0 };
    for (const p of SYNC_PROVIDERS) {
      if (counts[p.category] !== undefined) counts[p.category] += 1;
    }
    if (dom.syncFilters) {
      Object.entries(counts).forEach(([cat, val]) => {
        const el = dom.syncFilters.querySelector(`[data-sync-count="${cat}"]`);
        if (el) el.textContent = String(val);
      });
    }

    const selCount = state.syncSelected.size;
    if (dom.btnSyncClearSelection) {
      dom.btnSyncClearSelection.hidden = selCount === 0;
      dom.btnSyncClearSelection.disabled = state.syncBatchRunning;
      dom.btnSyncClearSelection.textContent = `Clear (${selCount})`;
    }

    if (dom.btnSyncAll && !state.syncBatchRunning) {
      const label = dom.btnSyncAll.querySelector(".btn-label");
      if (label) {
        label.textContent =
          selCount > 0
            ? `Sync Selected (${selCount})`
            : `Sync All (${SYNC_PROVIDERS.length})`;
      }
      dom.btnSyncAll.classList.toggle("btn-primary", selCount > 0);
      dom.btnSyncAll.classList.toggle("btn-secondary", selCount === 0);
    }
  }

  function renderSyncCard(provider) {
    const isRunning = state.syncRunning.has(provider.id);
    const isSelected = state.syncSelected.has(provider.id);
    const status = state.syncStatus[provider.id] || { state: "ready" };

    let statusClass = "";
    let dotClass = "";
    let statusText = "Ready";
    let statusTitle = "Not synced in this session";

    if (isRunning) {
      statusClass = "is-syncing";
      dotClass = "is-live";
      statusText = "Syncing";
      statusTitle = `Syncing ${provider.name}...`;
    } else if (status.state === "synced") {
      statusClass = "is-synced";
      dotClass = "is-live";
      statusText = status.time;
      statusTitle = `Synced at ${status.time} (${status.filesCount} file${
        status.filesCount === 1 ? "" : "s"
      })`;
    } else if (status.state === "error") {
      statusClass = "is-error";
      dotClass = "is-error";
      statusText = "Failed";
      statusTitle = status.error || "Sync failed";
    }

    return `
      <article class="sync-card ${isSelected ? "is-selected" : ""}" data-sync-card="${escapeHtml(provider.id)}">
        <div class="sync-card-head">
          <div class="sync-agent-identity">
            <div class="sync-agent-badge mono" aria-hidden="true">${escapeHtml(provider.monogram)}</div>
            <div class="sync-agent-titles">
              <h2 class="sync-agent-name" title="${escapeHtml(provider.name)}">${escapeHtml(provider.name)}</h2>
              <div class="sync-agent-meta-row">
                <span class="sync-agent-tag mono">${escapeHtml(provider.id)}</span>
                <span class="kind-badge sync-cat-badge">${escapeHtml(provider.categoryLabel)}</span>
              </div>
            </div>
          </div>
          <span
            class="sync-status-pill mono ${statusClass}"
            data-sync-meta="${escapeHtml(provider.id)}"
            title="${escapeHtml(statusTitle)}"
          >
            <span class="status-dot ${dotClass}" aria-hidden="true"></span>
            <span>${escapeHtml(statusText)}</span>
          </span>
        </div>

        <ul class="sync-targets-list mono">
          <li title="Instructions: ${escapeHtml(provider.instructions)}">
            <span class="target-role">Rules</span>
            <span class="target-path">${escapeHtml(provider.instructions)}</span>
          </li>
          <li title="Skills: ${escapeHtml(provider.skills)}">
            <span class="target-role">Skills</span>
            <span class="target-path">${escapeHtml(provider.skills)}</span>
          </li>
          <li title="MCP Config: ${escapeHtml(provider.mcps)}">
            <span class="target-role">MCP</span>
            <span class="target-path">${escapeHtml(provider.mcps)}</span>
          </li>
        </ul>

        <div class="sync-card-actions">
          <button
            type="button"
            class="sync-select-btn"
            data-sync-select="${escapeHtml(provider.id)}"
            aria-pressed="${isSelected ? "true" : "false"}"
            aria-label="Select ${escapeHtml(provider.name)} for batch sync"
            title="${isSelected ? "Remove from batch sync" : "Select for batch sync"}"
            ${state.syncBatchRunning ? "disabled" : ""}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </button>

          <button
            type="button"
            class="btn btn-primary btn-sm btn-sync-target"
            data-sync-target="${escapeHtml(provider.id)}"
            ${isRunning || state.syncBatchRunning ? "disabled" : ""}
          >
            <span class="btn-spinner" aria-hidden="true" ${isRunning ? "" : "hidden"}></span>
            <svg class="btn-icon sync-default-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${isRunning ? "hidden" : ""}>
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
              <path d="M3 3v5h5"></path>
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"></path>
              <path d="M16 16h5v5"></path>
            </svg>
            <span class="btn-label">${isRunning ? "Syncing..." : "Sync"}</span>
          </button>
        </div>
      </article>
    `;
  }

  function renderSyncView() {
    updateSyncCountsAndBatchControls();
    if (!dom.syncGrid) return;

    const filtered = getFilteredSyncProviders();
    if (filtered.length === 0) {
      dom.syncGrid.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </div>
          <h3 class="empty-title">No matching providers</h3>
          <p class="empty-desc">No AI coding agent matches the current category filter or search query.</p>
          <button type="button" class="btn btn-secondary" data-empty-action="clear-sync-filters">Reset Filters</button>
        </div>
      `;
      return;
    }

    dom.syncGrid.innerHTML = filtered.map(renderSyncCard).join("");
  }

  function toggleSyncSelection(targetId) {
    if (state.syncBatchRunning) return;
    if (state.syncSelected.has(targetId)) {
      state.syncSelected.delete(targetId);
    } else {
      state.syncSelected.add(targetId);
    }
    renderSyncView();
  }

  function setSyncFilter(category) {
    state.syncCategory = category;
    if (dom.syncFilters) {
      dom.syncFilters.querySelectorAll(".filter-pill").forEach((pill) => {
        const active = pill.dataset.syncCategory === category;
        pill.classList.toggle("is-active", active);
        pill.setAttribute("aria-selected", active ? "true" : "false");
      });
    }
    renderSyncView();
  }

  async function runSyncTarget(target, options = {}) {
    if (state.syncRunning.has(target)) return false;
    state.syncRunning.add(target);
    renderSyncView();

    const provider = SYNC_PROVIDERS.find((p) => p.id === target);
    const displayName = provider ? provider.name : target;

    try {
      const data = await apiRequest("/api/sync", {
        method: "POST",
        body: { target },
      });

      const files = Array.isArray(data.files_written) ? data.files_written : [];
      const timeStr = formatTime();
      const summaryParts = [
        `${data.instructions_synced || 0} instr`,
        `${data.skills_synced || 0} skills`,
        `${data.plugins_synced || 0} plugins`,
        `${data.mcp_servers_synced || 0} mcps`,
      ];

      state.syncStatus[target] = {
        state: "synced",
        time: timeStr,
        filesCount: files.length,
      };

      state.syncLog.unshift({
        time: timeStr,
        target: data.target || target,
        ok: true,
        summary: summaryParts.join(" · "),
        files,
      });

      renderSyncLog();
      if (!options.silentToast) {
        showToast({
          title: `Synced ${displayName}`,
          detail: `Wrote ${files.length} file${files.length === 1 ? "" : "s"} (${summaryParts.join(
            ", "
          )})`,
          type: "success",
        });
      }
      return true;
    } catch (err) {
      const timeStr = formatTime();
      const msg = err.rawMessage || err.message;
      state.syncStatus[target] = {
        state: "error",
        time: timeStr,
        error: msg,
      };
      state.syncLog.unshift({
        time: timeStr,
        target,
        ok: false,
        error: msg,
        files: [],
      });
      renderSyncLog();
      if (!options.silentToast) {
        showToast({
          title: `Sync failed for ${displayName}`,
          detail: msg,
          type: "error",
          duration: 5500,
        });
      }
      return false;
    } finally {
      state.syncRunning.delete(target);
      renderSyncView();
    }
  }

  async function runSyncAllTargets() {
    if (state.syncBatchRunning) return;
    const targets =
      state.syncSelected.size > 0
        ? SYNC_PROVIDERS.filter((p) => state.syncSelected.has(p.id)).map((p) => p.id)
        : SYNC_PROVIDERS.map((p) => p.id);

    if (targets.length === 0) return;

    state.syncBatchRunning = true;
    let succeeded = 0;
    let failed = 0;
    renderSyncView();

    try {
      for (let i = 0; i < targets.length; i += 1) {
        setButtonLoading(dom.btnSyncAll, true, `Syncing ${i + 1}/${targets.length}...`);
        const ok = await runSyncTarget(targets[i], { silentToast: targets.length > 1 });
        if (ok) succeeded += 1;
        else failed += 1;
      }

      if (targets.length > 1) {
        showToast({
          title:
            failed === 0
              ? `Synced ${succeeded} provider${succeeded === 1 ? "" : "s"}`
              : `Batch sync finished (${succeeded} ok, ${failed} failed)`,
          detail: "Check Sync Activity Log below for written file paths.",
          type: failed === 0 ? "success" : "error",
          duration: 4500,
        });
      }
    } finally {
      state.syncBatchRunning = false;
      setButtonLoading(dom.btnSyncAll, false);
      renderSyncView();
    }
  }

  function renderSyncLog() {
    const count = state.syncLog.length;
    dom.syncLogCount.textContent = `${count} run${count === 1 ? "" : "s"}`;

    if (count === 0) {
      dom.syncLogBody.innerHTML = `
        <div class="terminal-empty">
          <span class="term-prompt">$</span> Ready. Run a sync target above to inspect every written or updated file path.
        </div>
      `;
      return;
    }

    dom.syncLogBody.innerHTML = state.syncLog
      .map((entry) => {
        if (!entry.ok) {
          return `
            <div class="log-entry">
              <div class="log-head">
                <span class="log-time">[${escapeHtml(entry.time)}]</span>
                <span class="log-cmd">sweat sync ${escapeHtml(entry.target)}</span>
                <span class="log-error">ERR ${escapeHtml(entry.error)}</span>
              </div>
            </div>
          `;
        }

        const filesHtml = entry.files.length
          ? `<ul class="log-files">${entry.files
              .map(
                (f) =>
                  `<li class="log-file-item"><span class="log-file-plus">+</span>${escapeHtml(f)}</li>`
              )
              .join("")}</ul>`
          : `<ul class="log-files"><li class="log-file-item"><span class="log-time">(no files written)</span></li></ul>`;

        return `
          <div class="log-entry">
            <div class="log-head">
              <span class="log-time">[${escapeHtml(entry.time)}]</span>
              <span class="log-cmd">sweat sync ${escapeHtml(entry.target)}</span>
              <span class="log-summary">— ${escapeHtml(entry.summary)}</span>
            </div>
            ${filesHtml}
          </div>
        `;
      })
      .join("");
  }

  function formatSyncLogPlaintext() {
    return state.syncLog
      .map((entry) => {
        if (!entry.ok) {
          return `[${entry.time}] sweat sync ${entry.target} — ERR ${entry.error}`;
        }
        const header = `[${entry.time}] sweat sync ${entry.target} — ${entry.summary}`;
        const lines = entry.files.map((f) => `  + ${f}`);
        return [header, ...lines].join("\n");
      })
      .join("\n\n");
  }

  // ------------------------------------------------------------------------
  // Inspector Drawer
  // ------------------------------------------------------------------------
  async function openInspector(kind, id) {
    const seq = ++drawerRequestSeq;
    const item = findInstalledItem(kind, id);
    const normKind = normalizeKind(kind);

    state.drawer = {
      open: true,
      item,
      kind,
      id,
      loading: true,
      format: normKind === "mcp" ? "json" : "markdown",
      filename: normKind === "mcp" ? `${id}.mcp.json` : (item && item.entrypoint) || "SKILL.md",
      content: "",
      mode: "formatted",
      error: null,
    };

    dom.drawerKindBadge.textContent = kindLabel(normKind);
    dom.drawerTitle.textContent = id;
    dom.drawerFilename.textContent = state.drawer.filename;
    dom.btnDrawerCopy.disabled = true;
    dom.drawerModeSwitch.hidden = true;
    renderDrawerMeta(item);
    syncDrawerToggleWithState();

    dom.drawerBody.innerHTML = `
      <div class="skeleton-card" style="height:auto;border:none;background:transparent;padding:0;">
        <div class="skeleton-line w-40"></div>
        <div class="skeleton-line w-85"></div>
        <div class="skeleton-line w-85"></div>
        <div class="skeleton-line w-65"></div>
      </div>
    `;

    dom.drawerBackdrop.hidden = false;
    // Force reflow so opacity transition fires cleanly
    void dom.drawerBackdrop.offsetWidth;
    dom.drawerBackdrop.classList.add("is-open");
    dom.inspectorDrawer.classList.add("is-open");
    dom.inspectorDrawer.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    dom.btnDrawerClose.focus();

    try {
      const qs = `kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`;
      const data = await apiRequest(`/api/item/content?${qs}`);
      if (seq !== drawerRequestSeq || !state.drawer.open) return;

      state.drawer.loading = false;
      state.drawer.filename = data.filename || state.drawer.filename;
      state.drawer.format = (data.format || "text").toLowerCase();
      state.drawer.content = typeof data.content === "string" ? data.content : "";
      state.drawer.error = null;

      dom.drawerFilename.textContent = state.drawer.filename;
      dom.btnDrawerCopy.disabled = !state.drawer.content;

      const isMarkdown = state.drawer.format === "markdown" || /\.md$/i.test(state.drawer.filename);
      dom.drawerModeSwitch.hidden = !isMarkdown;
      updateDrawerModeButtons();
      renderDrawerContent();
    } catch (err) {
      if (seq !== drawerRequestSeq || !state.drawer.open) return;
      state.drawer.loading = false;
      state.drawer.error = err.rawMessage || err.message;
      dom.btnDrawerCopy.disabled = true;
      dom.drawerModeSwitch.hidden = true;
      renderDrawerContent();
    }
  }

  function closeInspector() {
    if (!state.drawer.open) return;
    state.drawer.open = false;
    dom.drawerBackdrop.classList.remove("is-open");
    dom.inspectorDrawer.classList.remove("is-open");
    dom.inspectorDrawer.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    setTimeout(() => {
      if (!state.drawer.open) {
        dom.drawerBackdrop.hidden = true;
      }
    }, 220);
  }

  function syncDrawerToggleWithState() {
    if (!state.drawer.open) return;
    const item = findInstalledItem(state.drawer.kind, state.drawer.id);
    if (!item) {
      dom.drawerToggleWrap.hidden = true;
      return;
    }
    state.drawer.item = item;
    dom.drawerToggleWrap.hidden = false;
    const isBusy = state.togglingKeys.has(itemKey(item.kind, item.id));
    dom.drawerToggleSwitch.setAttribute("aria-checked", item.enabled ? "true" : "false");
    dom.drawerToggleSwitch.setAttribute("aria-busy", isBusy ? "true" : "false");
    dom.drawerToggleSwitch.disabled = isBusy;
  }

  function renderDrawerMeta(item) {
    if (!item) {
      dom.drawerMeta.hidden = true;
      return;
    }
    const chips = [];
    if (normalizeKind(item.kind) === "mcp") {
      chips.push({ k: "transport", v: isMcpRemote(item) ? "http/sse" : "stdio" });
      if (item.command) chips.push({ k: "cmd", v: formatMcpCommand(item) });
      if (item.url) chips.push({ k: "url", v: item.url });
      if (Array.isArray(item.env) && item.env.length) {
        chips.push({ k: "env", v: item.env.map((e) => e.key).join(", ") });
      }
    } else {
      if (item.source) chips.push({ k: "source", v: item.source });
      if (item.git_ref) chips.push({ k: "ref", v: item.git_ref });
      if (item.local_dir) chips.push({ k: "local", v: item.local_dir });
    }

    if (chips.length === 0) {
      dom.drawerMeta.hidden = true;
      return;
    }

    dom.drawerMeta.innerHTML = chips
      .map(
        (c) => `
        <span class="drawer-meta-chip" title="${escapeHtml(c.v)}">
          <span class="drawer-meta-key">${escapeHtml(c.k)}:</span>
          <span class="drawer-meta-val">${escapeHtml(c.v)}</span>
        </span>
      `
      )
      .join("");
    dom.drawerMeta.hidden = false;
  }

  function updateDrawerModeButtons() {
    dom.drawerModeSwitch.querySelectorAll("[data-drawer-mode]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.drawerMode === state.drawer.mode);
    });
  }

  function renderDrawerContent() {
    if (state.drawer.error) {
      const canFetch =
        state.drawer.item &&
        normalizeKind(state.drawer.item.kind) !== "mcp" &&
        state.drawer.item.source;
      dom.drawerBody.innerHTML = `
        <div class="drawer-error-box">
          <h3 class="drawer-error-title">Content unavailable</h3>
          <p class="drawer-error-msg">${escapeHtml(state.drawer.error)}</p>
          ${
            canFetch
              ? `<button type="button" class="btn btn-primary btn-sm" id="btn-drawer-fetch-missing">Fetch from Source</button>`
              : ""
          }
        </div>
      `;
      const fetchBtn = $("btn-drawer-fetch-missing");
      if (fetchBtn && state.drawer.item) {
        fetchBtn.addEventListener("click", async () => {
          fetchBtn.disabled = true;
          fetchBtn.textContent = "Fetching...";
          const ok = await installPackage(state.drawer.item.source);
          if (ok && state.drawer.open) {
            openInspector(state.drawer.kind, state.drawer.id);
          } else {
            fetchBtn.disabled = false;
            fetchBtn.textContent = "Fetch from Source";
          }
        });
      }
      return;
    }

    const fmt = state.drawer.format;
    const isJson = fmt === "json" || /\.json$/i.test(state.drawer.filename);
    const isMarkdown = fmt === "markdown" || /\.md$/i.test(state.drawer.filename);

    if (isJson) {
      dom.drawerBody.innerHTML = `<pre class="code-viewer">${highlightJson(state.drawer.content)}</pre>`;
      return;
    }

    if (isMarkdown && state.drawer.mode === "formatted") {
      dom.drawerBody.innerHTML = `<article class="markdown-body">${renderMarkdown(
        state.drawer.content
      )}</article>`;
      return;
    }

    dom.drawerBody.innerHTML = `<pre class="code-viewer">${escapeHtml(state.drawer.content)}</pre>`;
  }

  // ------------------------------------------------------------------------
  // Navigation & Mobile Sidebar
  // ------------------------------------------------------------------------
  function switchView(viewName, options = {}) {
    if (!dom.views[viewName]) return;
    state.view = viewName;

    Object.entries(dom.views).forEach(([key, section]) => {
      const active = key === viewName;
      section.hidden = !active;
      section.classList.toggle("is-active", active);
    });

    dom.navItems.forEach((btn) => {
      const active = btn.dataset.view === viewName;
      btn.classList.toggle("is-active", active);
      if (active) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    if (window.location.hash !== `#${viewName}`) {
      history.replaceState(null, "", `#${viewName}`);
    }

    closeMobileSidebar();

    // Pre-load or render cached registry items when opening Explore
    if (viewName === "explore") {
      if (!state.exploreLoaded && !state.exploreLoading) {
        loadExploreSearch(state.exploreQuery);
      } else {
        renderExploreGrid();
      }
    }

    // Load detected agents when opening Agents view if not yet scanned
    if (viewName === "agents") {
      if (!state.agentsLoaded && !state.agentsLoading) {
        loadDetectedAgents();
      } else {
        renderAgentsView();
      }
    }

    if (options.focusInput) {
      const targetEl = $(options.focusInput);
      if (targetEl) {
        setTimeout(() => targetEl.focus(), 40);
      }
    }
  }

  function openMobileSidebar() {
    dom.sidebar.classList.add("is-open");
    dom.sidebarBackdrop.hidden = false;
    dom.btnMobileMenu.setAttribute("aria-expanded", "true");
  }

  function closeMobileSidebar() {
    dom.sidebar.classList.remove("is-open");
    dom.sidebarBackdrop.hidden = true;
    dom.btnMobileMenu.setAttribute("aria-expanded", "false");
  }

  function setInstalledFilter(kind) {
    state.installedFilter = kind;
    dom.installedFilters.querySelectorAll(".filter-pill").forEach((pill) => {
      const active = pill.dataset.kind === kind;
      pill.classList.toggle("is-active", active);
      pill.setAttribute("aria-selected", active ? "true" : "false");
    });
    renderInstalledView();
  }

  function setExploreFilter(kind) {
    state.exploreFilter = kind;
    dom.exploreFilters.querySelectorAll(".filter-pill").forEach((pill) => {
      const active = pill.dataset.kind === kind;
      pill.classList.toggle("is-active", active);
      pill.setAttribute("aria-selected", active ? "true" : "false");
    });
    renderExploreGrid();
  }

  function setMcpsFilter(filter) {
    state.mcpsFilter = filter;
    dom.mcpsFilters.querySelectorAll(".filter-pill").forEach((pill) => {
      const active = pill.dataset.mcpFilter === filter;
      pill.classList.toggle("is-active", active);
      pill.setAttribute("aria-selected", active ? "true" : "false");
    });
    renderMcpsView();
  }

  // ------------------------------------------------------------------------
  // Event Binding
  // ------------------------------------------------------------------------
  function bindEvents() {
    // Sidebar navigation
    dom.navItems.forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    dom.brandLinks.forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        switchView(link.dataset.navTarget || "installed");
      });
    });

    // Mobile drawer controls
    dom.btnMobileMenu.addEventListener("click", openMobileSidebar);
    dom.btnSidebarClose.addEventListener("click", closeMobileSidebar);
    dom.sidebarBackdrop.addEventListener("click", closeMobileSidebar);
    dom.btnMobileRefresh.addEventListener("click", () => {
      loadWorkspaceData();
      if (state.view === "agents" || state.agentsLoaded) {
        loadDetectedAgents({ silent: state.view !== "agents" });
      }
    });

    // Connection retry & refresh
    dom.btnRetryConnection.addEventListener("click", () => {
      loadWorkspaceData();
      if (state.view === "agents" || state.agentsError) {
        loadDetectedAgents();
      }
    });
    dom.btnRefreshInstalled.addEventListener("click", () => loadWorkspaceData());
    dom.btnQuickAdd.addEventListener("click", () =>
      switchView("explore", { focusInput: "github-install-input" })
    );
    dom.btnMcpsGoSync.addEventListener("click", () => switchView("sync"));

    // Update Registry buttons
    dom.btnUpdateRegistry.addEventListener("click", handleUpdateRegistry);
    dom.btnExploreUpdateRegistry.addEventListener("click", handleUpdateRegistry);

    // Metric card quick filters
    dom.metricCards.forEach((card) => {
      card.addEventListener("click", () => {
        const targetFilter = card.dataset.metricFilter;
        if (targetFilter) {
          setInstalledFilter(targetFilter);
        }
      });
    });

    // Installed filters & search
    dom.installedFilters.addEventListener("click", (e) => {
      const pill = e.target.closest(".filter-pill");
      if (!pill) return;
      setInstalledFilter(pill.dataset.kind || "all");
    });

    dom.installedSearch.addEventListener("input", (e) => {
      state.installedQuery = e.target.value;
      renderInstalledView();
    });

    // Explore Direct GitHub Install
    dom.githubInstallForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const raw = dom.githubInstallInput.value.trim();
      if (!raw) {
        dom.githubInstallInput.focus();
        return;
      }
      await installPackage(raw, { fromDirectBar: true });
    });

    dom.exampleChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        dom.githubInstallInput.value = chip.dataset.fillSource || "";
        dom.githubInstallInput.focus();
      });
    });

    // Explore filters & debounced search
    dom.exploreFilters.addEventListener("click", (e) => {
      const pill = e.target.closest(".filter-pill");
      if (!pill) return;
      setExploreFilter(pill.dataset.kind || "all");
    });

    dom.exploreSearch.addEventListener("input", (e) => {
      state.exploreQuery = e.target.value;
      clearTimeout(exploreDebounceTimer);
      exploreDebounceTimer = setTimeout(() => {
        loadExploreSearch(state.exploreQuery);
      }, 220);
    });

    // MCPs filters & search
    dom.mcpsFilters.addEventListener("click", (e) => {
      const pill = e.target.closest(".filter-pill");
      if (!pill) return;
      setMcpsFilter(pill.dataset.mcpFilter || "all");
    });

    dom.mcpsSearch.addEventListener("input", (e) => {
      state.mcpsQuery = e.target.value;
      renderMcpsView();
    });

    // Delegated card actions across Installed, Explore, and MCPs
    document.addEventListener("click", async (e) => {
      const toggleBtn = e.target.closest("[data-toggle-kind][data-toggle-id]");
      if (toggleBtn) {
        handleToggle(toggleBtn.dataset.toggleKind, toggleBtn.dataset.toggleId);
        return;
      }

      const inspectBtn = e.target.closest("[data-inspect-kind][data-inspect-id]");
      if (inspectBtn) {
        openInspector(inspectBtn.dataset.inspectKind, inspectBtn.dataset.inspectId);
        return;
      }

      const regInstallBtn = e.target.closest("[data-registry-install]");
      if (regInstallBtn) {
        installPackage(regInstallBtn.dataset.registryInstall, { fromDirectBar: false });
        return;
      }

      const copyBtn = e.target.closest("[data-copy-text]");
      if (copyBtn) {
        try {
          await copyToClipboard(copyBtn.dataset.copyText || "");
          showToast({ title: "Copied to clipboard", type: "info", duration: 2000 });
        } catch (_err) {
          showToast({ title: "Copy failed", type: "error" });
        }
        return;
      }

      const emptyAction = e.target.closest("[data-empty-action]");
      if (emptyAction) {
        const act = emptyAction.dataset.emptyAction;
        if (act === "explore") {
          switchView("explore", { focusInput: "github-install-input" });
        } else if (act === "clear-installed-filters") {
          state.installedQuery = "";
          dom.installedSearch.value = "";
          setInstalledFilter("all");
        } else if (act === "clear-explore-filters") {
          state.exploreQuery = "";
          dom.exploreSearch.value = "";
          setExploreFilter("all");
          loadExploreSearch("");
        } else if (act === "clear-mcps-filters") {
          state.mcpsQuery = "";
          dom.mcpsSearch.value = "";
          setMcpsFilter("all");
        } else if (act === "clear-sync-filters") {
          state.syncQuery = "";
          dom.syncSearch.value = "";
          setSyncFilter("all");
        } else if (act === "clear-agents-filters") {
          state.agentsQuery = "";
          dom.agentsSearch.value = "";
          setAgentsFilter("all");
        } else if (act === "rescan-agents") {
          loadDetectedAgents({ announceToast: true });
        } else if (act === "update-registry") {
          handleUpdateRegistry();
        }
      }
    });

    // Detected Agents filters, search, actions & log
    dom.btnAgentsRescan.addEventListener("click", () => {
      loadDetectedAgents({ announceToast: true });
    });

    dom.btnSyncGlobal.addEventListener("click", runSyncGlobal);

    dom.agentsFilters.addEventListener("click", (e) => {
      const pill = e.target.closest(".filter-pill");
      if (!pill) return;
      setAgentsFilter(pill.dataset.agentsFilter || "all");
    });

    dom.agentsSearch.addEventListener("input", (e) => {
      state.agentsQuery = e.target.value;
      renderAgentsView();
    });

    dom.agentsGrid.addEventListener("click", (e) => {
      const importBtn = e.target.closest("[data-import-target]");
      if (importBtn) {
        const target = importBtn.dataset.importTarget;
        if (target) runImportAgent(target);
      }
    });

    dom.btnCopyAgentsLog.addEventListener("click", async () => {
      if (state.agentsLog.length === 0) {
        showToast({ title: "Activity log is empty", type: "info", duration: 2000 });
        return;
      }
      try {
        await copyToClipboard(formatAgentsLogPlaintext());
        showToast({ title: "Copied activity log", type: "info", duration: 2200 });
      } catch (_err) {
        showToast({ title: "Unable to copy log", type: "error" });
      }
    });

    dom.btnClearAgentsLog.addEventListener("click", () => {
      state.agentsLog = [];
      renderAgentsLog();
    });

    // Sync Panel filters, search & delegated card actions
    dom.syncFilters.addEventListener("click", (e) => {
      const pill = e.target.closest(".filter-pill");
      if (!pill) return;
      setSyncFilter(pill.dataset.syncCategory || "all");
    });

    dom.syncSearch.addEventListener("input", (e) => {
      state.syncQuery = e.target.value;
      renderSyncView();
    });

    dom.syncGrid.addEventListener("click", (e) => {
      const syncBtn = e.target.closest("[data-sync-target]");
      if (syncBtn) {
        const target = syncBtn.dataset.syncTarget;
        if (target) runSyncTarget(target);
        return;
      }

      const selectBtn = e.target.closest("[data-sync-select]");
      if (selectBtn) {
        const target = selectBtn.dataset.syncSelect;
        if (target) toggleSyncSelection(target);
      }
    });

    dom.btnSyncClearSelection.addEventListener("click", () => {
      if (state.syncBatchRunning) return;
      state.syncSelected.clear();
      renderSyncView();
    });

    dom.btnSyncAll.addEventListener("click", runSyncAllTargets);

    dom.btnCopySyncLog.addEventListener("click", async () => {
      if (state.syncLog.length === 0) {
        showToast({ title: "Sync log is empty", type: "info", duration: 2000 });
        return;
      }
      try {
        await copyToClipboard(formatSyncLogPlaintext());
        showToast({ title: "Copied sync log", type: "info", duration: 2200 });
      } catch (_err) {
        showToast({ title: "Unable to copy log", type: "error" });
      }
    });

    dom.btnClearSyncLog.addEventListener("click", () => {
      state.syncLog = [];
      renderSyncLog();
    });

    // Inspector Drawer controls
    dom.btnDrawerClose.addEventListener("click", closeInspector);
    dom.drawerBackdrop.addEventListener("click", closeInspector);

    dom.drawerToggleSwitch.addEventListener("click", () => {
      if (state.drawer.open && state.drawer.kind && state.drawer.id) {
        handleToggle(state.drawer.kind, state.drawer.id);
      }
    });

    dom.drawerModeSwitch.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-drawer-mode]");
      if (!btn) return;
      state.drawer.mode = btn.dataset.drawerMode;
      updateDrawerModeButtons();
      renderDrawerContent();
    });

    dom.btnDrawerCopy.addEventListener("click", async () => {
      if (!state.drawer.content) return;
      try {
        await copyToClipboard(state.drawer.content);
        const label = dom.btnDrawerCopy.querySelector(".btn-label");
        if (label) {
          label.textContent = "Copied";
          clearTimeout(drawerCopyTimer);
          drawerCopyTimer = setTimeout(() => {
            label.textContent = "Copy";
          }, 1500);
        }
        showToast({
          title: `Copied ${state.drawer.filename}`,
          type: "info",
          duration: 2000,
        });
      } catch (_err) {
        showToast({ title: "Clipboard copy failed", type: "error" });
      }
    });

    // Keyboard shortcuts: `/` focuses search, `Esc` closes drawer / sidebar
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (state.drawer.open) {
          e.preventDefault();
          closeInspector();
          return;
        }
        if (dom.sidebar.classList.contains("is-open")) {
          e.preventDefault();
          closeMobileSidebar();
          return;
        }
        const activeTag = document.activeElement && document.activeElement.tagName;
        if (activeTag === "INPUT" && document.activeElement.type === "search") {
          document.activeElement.blur();
        }
        return;
      }

      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const activeEl = document.activeElement;
        const isTyping =
          activeEl &&
          (activeEl.tagName === "INPUT" ||
            activeEl.tagName === "TEXTAREA" ||
            activeEl.tagName === "SELECT" ||
            activeEl.isContentEditable);
        if (isTyping || state.drawer.open) return;

        e.preventDefault();
        if (state.view === "installed") {
          dom.installedSearch.focus();
          dom.installedSearch.select();
        } else if (state.view === "explore") {
          dom.exploreSearch.focus();
          dom.exploreSearch.select();
        } else if (state.view === "mcps") {
          dom.mcpsSearch.focus();
          dom.mcpsSearch.select();
        } else if (state.view === "agents") {
          dom.agentsSearch.focus();
          dom.agentsSearch.select();
        } else if (state.view === "sync") {
          dom.syncSearch.focus();
          dom.syncSearch.select();
        } else {
          switchView("installed", { focusInput: "installed-search" });
        }
      }
    });

    // Deep-link hash changes
    window.addEventListener("hashchange", () => {
      const hashView = window.location.hash.replace(/^#/, "");
      if (dom.views[hashView] && hashView !== state.view) {
        switchView(hashView);
      }
    });
  }

  // ------------------------------------------------------------------------
  // Bootstrap
  // ------------------------------------------------------------------------
  async function init() {
    bindEvents();
    renderSyncView();
    renderAgentsView();
    renderAgentsLog();

    const initialHash = window.location.hash.replace(/^#/, "");
    if (dom.views[initialHash]) {
      switchView(initialHash);
    }

    await loadWorkspaceData();

    // Silently prefetch detected agents so sidebar Agents badge is live
    if (!state.agentsLoaded && !state.agentsLoading) {
      loadDetectedAgents({ silent: state.view !== "agents" });
    }

    // Silently prefetch registry count so Explore badge and grid are live
    apiRequest("/api/search?q=")
      .then((data) => {
        if (data && typeof data.total === "number") {
          dom.badgeExplore.textContent = String(data.total);
          if (!state.exploreLoaded && !state.exploreQuery) {
            state.exploreItems = Array.isArray(data.items) ? data.items : [];
            state.exploreTotal = data.total;
            state.exploreLoaded = true;
            renderExploreGrid();
          }
        }
      })
      .catch(() => {
        // Silent background check; user sees full error on Explore tab if needed
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
