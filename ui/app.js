/* ==========================================================================
   Sweat Hub — Vanilla JS Web UI Controller
   Zero frameworks · Zero build step · Strict REST API Contract
   ========================================================================== */

(() => {
  "use strict";

  // ------------------------------------------------------------------------
  // Sync Provider Catalog (14 Supported AI Coding Agents)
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
      globalInstructions: "~/.config/opencode/AGENTS.md",
      globalSkills: "~/.config/opencode/skills/",
      globalMcps: "~/.config/opencode/opencode.json",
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
      globalInstructions: "~/.codex/AGENTS.md",
      globalSkills: "~/.agents/skills/",
      globalMcps: "~/.codex/config.toml",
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
      globalInstructions: "~/.claude/CLAUDE.md",
      globalSkills: "~/.claude/skills/",
      globalMcps: "~/.claude.json",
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
      globalInstructions: "~/.agents/rules/sweat.md",
      globalSkills: "~/.agents/skills/",
      globalMcps: "~/.gemini/antigravity/mcp_config.json",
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
      globalInstructions: "~/.hermes/AGENTS.md",
      globalSkills: "~/.hermes/skills/",
      globalMcps: "~/.hermes/config.yaml",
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
      globalInstructions: "~/.cursor/rules/sweat.mdc",
      globalSkills: "~/.cursor/skills/",
      globalMcps: "~/.cursor/mcp.json",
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
      globalInstructions: "~/.grok/AGENTS.md",
      globalSkills: "~/.grok/skills/",
      globalMcps: "~/.grok/config.toml",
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
      globalInstructions: "~/.zcode/AGENTS.md",
      globalSkills: "~/.zcode/skills/",
      globalMcps: "~/.zcode/config.json",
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
      globalInstructions: "~/.codeium/windsurf/memories/global_rules.md",
      globalSkills: "~/.codeium/windsurf/skills/",
      globalMcps: "~/.codeium/windsurf/mcp_config.json",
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
      globalInstructions: "~/.copilot/copilot-instructions.md",
      globalSkills: "~/.copilot/skills/",
      globalMcps: "~/.copilot/mcp-config.json",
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
      globalInstructions: "~/.gemini/GEMINI.md",
      globalSkills: "~/.gemini/skills/",
      globalMcps: "~/.gemini/settings.json",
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
      globalInstructions: "~/.cline/rules/sweat.md",
      globalSkills: "~/.cline/skills/",
      globalMcps: "~/.cline/mcp.json",
    },
    {
      id: "qwen",
      name: "Qwen Code",
      monogram: "QW",
      category: "cli",
      categoryLabel: "CLI",
      instructions: "QWEN.md",
      skills: ".qwen/skills/",
      mcps: ".qwen/settings.json",
      globalInstructions: "~/.qwen/QWEN.md",
      globalSkills: "~/.qwen/skills/",
      globalMcps: "~/.qwen/settings.json",
    },
    {
      id: "harness",
      name: "Sweat Harness",
      monogram: "SH",
      category: "agent",
      categoryLabel: "Agent",
      instructions: "~/.sweat/global.yaml",
      skills: "~/.sweat/packages/",
      mcps: "~/.sweat/global.yaml",
      globalInstructions: "~/.sweat/global.yaml",
      globalSkills: "~/.sweat/packages/",
      globalMcps: "~/.sweat/global.yaml",
    },
  ];

  function providerPathsForScope(provider) {
    const isGlobal = Boolean(state.status && state.status.is_global_manifest);
    return {
      instructions: isGlobal && provider.globalInstructions ? provider.globalInstructions : provider.instructions,
      skills: isGlobal && provider.globalSkills ? provider.globalSkills : provider.skills,
      mcps: isGlobal && provider.globalMcps ? provider.globalMcps : provider.mcps,
    };
  }

  // ------------------------------------------------------------------------
  // State
  // ------------------------------------------------------------------------
  const PAGE_SIZE = 60;

  const state = {
    view: "installed",
    status: null,
    items: [],
    itemsLoaded: false,
    installedFilter: "all",
    installedStatusFilter: "all", // "all" | "active" | "inactive"
    installedQuery: "",
    installedLimit: PAGE_SIZE,

    exploreItems: [],
    exploreTotal: 0,
    exploreLoaded: false,
    exploreLoading: false,
    exploreFilter: "all",
    exploreCategory: "all",
    exploreCategories: [],
    exploreQuery: "",
    exploreLimit: PAGE_SIZE,
    autoUpdateAttempted: false,
    appUpdateBusy: false,
    appUpdateInfo: null,
    installingSources: new Set(),
    toggleAllBusy: false,
    toggleAllConfirmTimer: 0,

    mcpsFilter: "all",
    mcpsQuery: "",

    agents: [],
    agentsDetectedCount: 0,
    agentsTotalTargets: 14,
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
    syncPlan: null,
    syncPlanLoading: false,

    auditReport: null,
    auditLoading: false,
    auditTab: "findings",

    togglingKeys: new Set(),
    removingKeys: new Set(),
    armedRemoveKey: "",
    armedRemoveTimer: 0,
    updatingRegistry: false,

    targetModal: {
      open: false,
      mode: "install", // "install" | "edit"
      source: "",
      kind: "",
      id: "",
      name: "",
      description: "",
      fromDirectBar: false,
      scope: "global", // "global" | "project"
      targetMode: "all", // "all" | "specific"
      selectedTargets: new Set(),
      syncNow: true,
      busy: false,
      error: "",
    },

    harness: {
      subtab: "timeline",
      loaded: false,
      loading: false,
      runsLoaded: false,
      routersLoaded: false,
      profilesLoaded: false,
      runsError: null,
      routersError: null,
      profilesError: null,

      runs: [],
      runsFilter: "all",
      runsQuery: "",
      expandedRuns: {},
      smartRoute: false,
      runningTask: false,
      rollbackArmed: false,
      rollbackRunning: false,

      routers: [],
      workers: [],
      imageWorkers: [],
      defaultImageWorker: "",
      enableImageTool: false,
      defaultChain: [],
      probeResults: {},
      probingAll: false,
      probingAdhoc: false,
      probingRouters: new Set(),
      expandedRouterModels: new Set(),
      modelsQuery: "",

      profiles: [],
      profilesFilter: "all",
      profilesQuery: "",
      forgingProfile: false,
      forgedPreview: null,
      forgedPreviewMode: "rendered",
      exportingBundleName: "",
      publishBundle: null,

      generatingImage: false,
      activeImage: null,
      imageHistory: [],
    },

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
  let exploreCategoriesSeq = 0;
  let detectRequestSeq = 0;
  let harnessRequestSeq = 0;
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
    badgeAudit: $("badge-audit"),
    badgeHarness: $("badge-harness"),

    manifestPill: $("manifest-pill"),
    manifestFilename: $("manifest-filename"),
    fetcherIndicator: $("fetcher-status-indicator"),
    fetcherDot: $("fetcher-dot"),
    fetcherLabel: $("fetcher-label"),
    projectDirShort: $("project-dir-short"),
    sweatVersion: $("sweat-version"),
    btnUpdateRegistry: $("btn-update-registry"),
    btnAppUpdate: $("btn-app-update"),
    btnAppUpdateLabel: $("btn-app-update-label"),

    connectionBanner: $("connection-banner"),
    connectionBannerText: $("connection-banner-text"),
    btnRetryConnection: $("btn-retry-connection"),

    views: {
      installed: $("view-installed"),
      explore: $("view-explore"),
      mcps: $("view-mcps"),
      agents: $("view-agents"),
      sync: $("view-sync"),
      audit: $("view-audit"),
      harness: $("view-harness"),
    },

    // Installed
    hubOverviewStrip: $("hub-overview-strip"),
    hubHarnessDot: $("hub-harness-dot"),
    hubOverviewTitle: $("hub-overview-title"),
    hubOverviewChips: $("hub-overview-chips"),
    btnOverviewSyncHarness: $("btn-overview-sync-harness"),
    btnOverviewSyncDetected: $("btn-overview-sync-detected"),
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
    installedStatusFilters: $("installed-status-filters"),
    installedSearch: $("installed-search"),
    installedGrid: $("installed-grid"),
    btnEnableAll: $("btn-enable-all"),
    btnEnableAllLabel: $("btn-enable-all-label"),
    btnToggleAll: $("btn-toggle-all"),
    btnToggleAllLabel: $("btn-toggle-all-label"),

    // Explore
    githubInstallForm: $("github-install-form"),
    githubInstallInput: $("github-install-input"),
    btnGithubInstall: $("btn-github-install"),
    githubInstallFeedback: $("github-install-feedback"),
    exampleChips: Array.from(document.querySelectorAll("[data-fill-source]")),
    registryCountLabel: $("registry-count-label"),
    btnExploreUpdateRegistry: $("btn-explore-update-registry"),
    exploreFilters: $("explore-filters"),
    exploreCategories: $("explore-categories"),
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
    btnSyncPreview: $("btn-sync-preview"),
    btnSyncAll: $("btn-sync-all"),
    syncPlanPanel: $("sync-plan-panel"),
    syncPlanTitle: $("sync-plan-title"),
    syncPlanSummary: $("sync-plan-summary"),
    syncPlanList: $("sync-plan-list"),
    btnSyncPlanApply: $("btn-sync-plan-apply"),
    btnSyncPlanClose: $("btn-sync-plan-close"),
    syncFilters: $("sync-filters"),
    syncSearch: $("sync-search"),
    syncGrid: $("sync-grid"),
    syncLogCount: $("sync-log-count"),
    btnCopySyncLog: $("btn-copy-sync-log"),
    btnClearSyncLog: $("btn-clear-sync-log"),
    syncLogBody: $("sync-log-body"),

    // Health & Security Audit
    btnAuditRefresh: $("btn-audit-refresh"),
    btnAuditFixDrift: $("btn-audit-fix-drift"),
    auditMetricScore: $("audit-metric-score"),
    auditMetricSecurity: $("audit-metric-security"),
    auditMetricSpec: $("audit-metric-spec"),
    auditMetricTokens: $("audit-metric-tokens"),
    auditMetricDrift: $("audit-metric-drift"),
    auditFilters: $("audit-filters"),
    auditCountFindings: $("audit-count-findings"),
    auditCountSecurity: $("audit-count-security"),
    auditCountDrift: $("audit-count-drift"),
    auditCountSkills: $("audit-count-skills"),
    auditContent: $("audit-content"),

    // Harness
    harnessSubtitle: $("harness-subtitle"),
    btnHarnessRefresh: $("btn-harness-refresh"),
    harnessMetricRuns: $("harness-metric-runs"),
    harnessMetricWorkers: $("harness-metric-workers"),
    harnessMetricRouters: $("harness-metric-routers"),
    harnessMetricProfiles: $("harness-metric-profiles"),
    harnessMetricCards: Array.from(document.querySelectorAll("[data-harness-metric-tab]")),
    harnessSubtabs: $("harness-subtabs"),
    harnessPanels: {
      timeline: $("harness-panel-timeline"),
      routers: $("harness-panel-routers"),
      forge: $("harness-panel-forge"),
      images: $("harness-panel-images"),
    },
    harnessRunChainHint: $("harness-run-chain-hint"),
    btnHarnessRollback: $("btn-harness-rollback"),
    harnessRollbackConfirmBar: $("harness-rollback-confirm-bar"),
    btnHarnessRollbackCancel: $("btn-harness-rollback-cancel"),
    btnHarnessRollbackConfirm: $("btn-harness-rollback-confirm"),
    harnessRunForm: $("harness-run-form"),
    harnessPromptInput: $("harness-prompt-input"),
    harnessWorkerSelect: $("harness-worker-select"),
    harnessProfileSelect: $("harness-profile-select"),
    harnessSmartRoute: $("harness-smart-route"),
    btnHarnessRun: $("btn-harness-run"),
    harnessRunFeedback: $("harness-run-feedback"),
    harnessRunsCount: $("harness-runs-count"),
    harnessRunsFilters: $("harness-runs-filters"),
    harnessRunsSearch: $("harness-runs-search"),
    harnessRunsList: $("harness-runs-list"),

    harnessChainCount: $("harness-chain-count"),
    harnessDefaultChain: $("harness-default-chain"),
    harnessWorkersList: $("harness-workers-list"),
    btnHarnessProbeAll: $("btn-harness-probe-all"),
    harnessAdhocProbeForm: $("harness-adhoc-probe-form"),
    harnessProbeUrl: $("harness-probe-url"),
    harnessProbeEnv: $("harness-probe-env"),
    harnessProbeRouterId: $("harness-probe-router-id"),
    btnHarnessProbeAdhoc: $("btn-harness-probe-adhoc"),
    harnessProbeFeedback: $("harness-probe-feedback"),
    harnessModelsCount: $("harness-models-count"),
    harnessModelsSearch: $("harness-models-search"),
    harnessRoutersGrid: $("harness-routers-grid"),

    harnessForgeForm: $("harness-forge-form"),
    harnessForgeName: $("harness-forge-name"),
    harnessForgeArea: $("harness-forge-area"),
    harnessForgeDescription: $("harness-forge-description"),
    btnHarnessForge: $("btn-harness-forge"),
    harnessForgeFeedback: $("harness-forge-feedback"),
    harnessForgePreview: $("harness-forge-preview"),
    harnessForgePreviewBadge: $("harness-forge-preview-badge"),
    harnessForgePreviewName: $("harness-forge-preview-name"),
    harnessForgePreviewPath: $("harness-forge-preview-path"),
    harnessForgePreviewMode: $("harness-forge-preview-mode"),
    btnHarnessForgeExportBundle: $("btn-harness-forge-export-bundle"),
    btnHarnessForgeCopy: $("btn-harness-forge-copy"),
    harnessForgeBundle: $("harness-forge-bundle"),
    btnHarnessBundleCopyJson: $("btn-harness-bundle-copy-json"),
    btnHarnessBundleCopyPr: $("btn-harness-bundle-copy-pr"),
    btnHarnessBundleClose: $("btn-harness-bundle-close"),
    harnessForgeBundleJson: $("harness-forge-bundle-json"),
    harnessForgeBundleInstructions: $("harness-forge-bundle-instructions"),
    harnessForgePreviewBody: $("harness-forge-preview-body"),
    harnessProfilesFilters: $("harness-profiles-filters"),
    harnessProfilesSearch: $("harness-profiles-search"),
    harnessProfilesCount: $("harness-profiles-count"),
    harnessProfilesGrid: $("harness-profiles-grid"),

    harnessImageToolStatus: $("harness-image-tool-status"),
    harnessImageForm: $("harness-image-form"),
    harnessImagePrompt: $("harness-image-prompt"),
    harnessImageAspect: $("harness-image-aspect"),
    harnessImageWorker: $("harness-image-worker"),
    harnessImageOutput: $("harness-image-output"),
    btnHarnessGenerateImage: $("btn-harness-generate-image"),
    harnessImageFeedback: $("harness-image-feedback"),
    harnessImagePreviewPanel: $("harness-image-preview-panel"),
    harnessImagePreviewProvider: $("harness-image-preview-provider"),
    harnessImagePreviewModel: $("harness-image-preview-model"),
    harnessImageOpenLink: $("harness-image-open-link"),
    btnHarnessCopyImagePath: $("btn-harness-copy-image-path"),
    harnessImagePreviewImg: $("harness-image-preview-img"),
    harnessImagePreviewPath: $("harness-image-preview-path"),
    harnessImagePreviewStats: $("harness-image-preview-stats"),
    harnessImageHistory: $("harness-image-history"),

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

    // Target / Install Modal
    targetModalBackdrop: $("target-modal-backdrop"),
    targetModal: $("target-modal"),
    targetModalBadge: $("target-modal-badge"),
    targetModalTitle: $("target-modal-title"),
    targetModalSubtitle: $("target-modal-subtitle"),
    targetModalDesc: $("target-modal-desc"),
    targetModalScopeSection: $("target-modal-scope-section"),
    targetModalAgentsLabel: $("target-modal-agents-label"),
    targetSpecificCountPill: $("target-specific-count-pill"),
    targetAgentPicker: $("target-agent-picker"),
    targetAgentGrid: $("target-agent-grid"),
    targetModalSyncNow: $("target-modal-sync-now"),
    targetModalError: $("target-modal-error"),
    btnTargetModalClose: $("btn-target-modal-close"),
    btnTargetModalCancel: $("btn-target-modal-cancel"),
    btnTargetModalConfirm: $("btn-target-modal-confirm"),
    targetModalConfirmLabel: $("target-modal-confirm-label"),
    btnTargetSelectDetected: $("btn-target-select-detected"),
    btnTargetSelectAll: $("btn-target-select-all"),
    btnTargetSelectNone: $("btn-target-select-none"),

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

  function buildInstalledLookup() {
    const byKindId = new Map();
    const bySource = new Map();
    for (const it of state.items) {
      const k = itemKey(it.kind, it.id);
      if (!byKindId.has(k)) byKindId.set(k, it);
      if (it.source && !bySource.has(it.source)) bySource.set(it.source, it);
    }
    return { byKindId, bySource };
  }

  function findInstalledMatchForRegistry(entry, lookup = null) {
    if (lookup) {
      const byId = lookup.byKindId.get(itemKey(entry.kind, entry.id));
      if (byId) return byId;
      if (entry.source) {
        const bySrc = lookup.bySource.get(entry.source);
        if (bySrc) return bySrc;
      }
      return null;
    }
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
      const trimmedQuery = String(query || "").trim();
      const encoded = encodeURIComponent(query || "");
      const cat = state.exploreCategory && state.exploreCategory !== "all" ? state.exploreCategory : "";
      const kind = state.exploreFilter && state.exploreFilter !== "all" ? state.exploreFilter : "";
      const extra = `${cat ? `&category=${encodeURIComponent(cat)}` : ""}${kind ? `&kind=${encodeURIComponent(kind)}` : ""}`;
      const data = await apiRequest(`/api/search?q=${encoded}${extra}`);
      if (seq !== exploreRequestSeq) return;
      state.exploreItems = Array.isArray(data.items) ? data.items : [];
      state.exploreTotal =
        typeof data.total === "number" ? data.total : state.exploreItems.length;
      state.exploreLoaded = true;
      state.exploreLoading = false;

      if (!trimmedQuery && !cat && !kind) {
        dom.badgeExplore.textContent = String(state.exploreTotal);
      }
      if ((!trimmedQuery && !cat) || state.exploreCategories.length === 0) {
        loadExploreCategories();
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
    updateToggleAllButton();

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

      renderHubOverviewStrip();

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
      if (state.installedStatusFilter === "active" && !item.enabled) {
        return false;
      }
      if (state.installedStatusFilter === "inactive" && item.enabled) {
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

  function renderPaginationBar(target, shownCount, totalCount) {
    const remaining = Math.max(0, totalCount - shownCount);
    const nextBatch = Math.min(PAGE_SIZE, remaining);
    return `
      <div class="pagination-bar" role="navigation" aria-label="List pagination">
        <button
          type="button"
          class="btn btn-secondary pagination-btn-more"
          data-load-more="${escapeHtml(target)}"
        >
          <span>Show ${nextBatch} more</span>
          <span class="pagination-count mono">(showing ${shownCount} of ${totalCount})</span>
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm pagination-btn-all"
          data-load-all="${escapeHtml(target)}"
        >
          <span>Show all</span>
        </button>
      </div>
    `;
  }

  function renderInstalledView() {
    updateToggleAllButton();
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

    const visible = filtered.slice(0, state.installedLimit);
    const paginationHtml =
      filtered.length > visible.length
        ? renderPaginationBar("installed", visible.length, filtered.length)
        : "";
    dom.installedGrid.innerHTML = visible.map(renderInstalledCard).join("") + paginationHtml;
  }

  function providerNameById(id) {
    const found = SYNC_PROVIDERS.find((p) => p.id === id);
    return found ? found.name : id;
  }

  function detectedTargetSet() {
    const set = new Set();
    for (const a of state.agents || []) {
      if (a && a.detected && a.target) set.add(a.target);
    }
    if (state.status && state.status.harness_detected) set.add("harness");
    return set;
  }

  function renderHubOverviewStrip() {
    if (!dom.hubOverviewStrip) return;
    const detected = detectedTargetSet();
    const detectedList = SYNC_PROVIDERS.filter((p) => detected.has(p.id));
    const harnessReady = detected.has("harness");

    if (dom.hubHarnessDot) {
      dom.hubHarnessDot.className = `status-dot ${detectedList.length > 0 ? "is-live" : ""}`;
    }
    if (dom.hubOverviewTitle) {
      if (!state.agentsLoaded && detectedList.length === 0) {
        dom.hubOverviewTitle.textContent = "Scanning installed coding agents & Sweat Harness...";
      } else {
        const scopeLabel =
          state.status && state.status.is_global_manifest ? "Global Hub" : "Project Workspace";
        dom.hubOverviewTitle.textContent = `${scopeLabel} · ${detectedList.length} of ${SYNC_PROVIDERS.length} agents detected${
          harnessReady ? " · Sweat Harness connected" : ""
        }`;
      }
    }
    if (dom.hubOverviewChips) {
      dom.hubOverviewChips.innerHTML = detectedList.length
        ? detectedList
            .map(
              (p) =>
                `<span class="overview-agent-chip ${p.id === "harness" ? "is-harness" : ""}"><span class="status-dot is-live" aria-hidden="true"></span>${escapeHtml(p.name)}</span>`
            )
            .join("")
        : `<span class="overview-empty-hint">No local agents detected yet — install packages and sync anytime.</span>`;
    }
    if (dom.btnOverviewSyncHarness) {
      dom.btnOverviewSyncHarness.hidden = !harnessReady;
    }
  }

  function renderItemTargetsRow(item) {
    const targets = Array.isArray(item.targets) ? item.targets.filter(Boolean) : [];
    const pills =
      targets.length === 0
        ? `<span class="target-mini-pill is-global">All agents (Global)</span>`
        : targets
            .slice(0, 4)
            .map((t) => `<span class="target-mini-pill">${escapeHtml(providerNameById(t))}</span>`)
            .join("") +
          (targets.length > 4
            ? `<span class="target-mini-pill">+${targets.length - 4}</span>`
            : "");
    return `<div class="item-targets-row" data-edit-targets-kind="${escapeHtml(item.kind)}" data-edit-targets-id="${escapeHtml(item.id)}" title="Click to choose which agents receive this item">${pills}</div>`;
  }

  function renderInstalledCard(item) {
    const normKind = normalizeKind(item.kind);
    const key = itemKey(item.kind, item.id);
    const isBusy = state.togglingKeys.has(key) || state.removingKeys.has(key);
    const isArmedRemove = state.armedRemoveKey === key;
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

        ${renderItemTargetsRow(item)}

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
              class="btn btn-ghost btn-sm"
              data-edit-targets-kind="${escapeHtml(item.kind)}"
              data-edit-targets-id="${escapeHtml(item.id)}"
              title="Choose which agents receive this item"
            >
              <span>Agents</span>
            </button>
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
            <button
              type="button"
              class="btn btn-ghost btn-sm btn-danger-ghost ${isArmedRemove ? "is-armed-remove" : ""}"
              data-remove-kind="${escapeHtml(item.kind)}"
              data-remove-id="${escapeHtml(item.id)}"
              title="Remove from manifest"
              ${isBusy ? "disabled" : ""}
            >
              <span>${isArmedRemove ? "Confirm?" : "Remove"}</span>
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

    const hasActiveFilters =
      Boolean(state.exploreQuery.trim()) ||
      state.exploreCategory !== "all" ||
      state.exploreFilter !== "all";

    dom.registryCountLabel.textContent = hasActiveFilters
      ? `${filtered.length} match${filtered.length === 1 ? "" : "es"}`
      : `${state.exploreTotal} indexed`;

    if (state.exploreTotal === 0 && !hasActiveFilters) {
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

    const installedLookup = buildInstalledLookup();
    const visible = filtered.slice(0, state.exploreLimit);
    const paginationHtml =
      filtered.length > visible.length
        ? renderPaginationBar("explore", visible.length, filtered.length)
        : "";
    dom.exploreGrid.innerHTML =
      visible.map((entry) => renderExploreCard(entry, installedLookup)).join("") + paginationHtml;
  }

  async function loadExploreCategories() {
    const seq = ++exploreCategoriesSeq;
    try {
      const data = await apiRequest("/api/categories");
      if (seq !== exploreCategoriesSeq) return;
      const list = Array.isArray(data && data.categories) ? data.categories : [];
      state.exploreCategories = list;
      renderExploreCategoryPills();
    } catch (_err) {
      // Category pills are a convenience; registry search still works without them.
    }
  }

  function renderExploreCategoryPills() {
    if (!dom.exploreCategories) return;
    const pills = [
      `<button type="button" class="filter-pill ${state.exploreCategory === "all" ? "is-active" : ""}" data-category="all" role="tab" aria-selected="${state.exploreCategory === "all" ? "true" : "false"}">All categories</button>`,
      ...state.exploreCategories.map((c) => {
        const active = state.exploreCategory === c.category;
        return `<button type="button" class="filter-pill ${active ? "is-active" : ""}" data-category="${escapeHtml(c.category)}" role="tab" aria-selected="${active ? "true" : "false"}">${escapeHtml(c.category)} <span class="pill-count">${escapeHtml(String(c.count))}</span></button>`;
      }),
    ];
    dom.exploreCategories.innerHTML = pills.join("");
  }

  function setExploreCategory(category) {
    state.exploreCategory = category || "all";
    state.exploreLimit = PAGE_SIZE;
    renderExploreCategoryPills();
    loadExploreSearch(state.exploreQuery);
  }

  function renderExploreCard(entry, installedLookup = null) {
    const normKind = normalizeKind(entry.kind);
    const installedMatch = findInstalledMatchForRegistry(entry, installedLookup);
    const installArg = entry.id || entry.source;
    const isInstalling = state.installingSources.has(installArg);
    const tags = parseTags(entry.tags).slice(0, 5);
    const keywords = parseTags(entry.keywords).slice(0, 6);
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
              ${entry.category ? `<span class="kind-badge category-badge">${escapeHtml(entry.category)}</span>` : ""}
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

        ${
          keywords.length
            ? `<div class="item-keywords mono" title="Search keywords">${keywords
                .map((k) => `<span class="keyword-chip">${escapeHtml(k)}</span>`)
                .join(" ")}</div>`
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
          <p class="empty-desc">Add stdio or remote HTTP/SSE servers under <span class="mono">mcp_servers:</span> in <span class="mono">sweat.yaml</span> to manage and sync them across all 13 supported coding agents.</p>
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
  function getToggleAllScope() {
    const kind = state.installedFilter;
    const scoped = kind === "all"
      ? state.items
      : state.items.filter((it) => normalizeKind(it.kind) === kind);
    const noun = kind === "skill"
      ? "skills"
      : kind === "instruction"
        ? "instructions"
        : kind === "plugin"
          ? "plugins"
          : kind === "mcp"
            ? "MCPs"
            : "all";
    const kinds = kind === "all" ? [] : [kind];
    return { kind, kinds, noun, scoped };
  }

  function updateToggleAllButton() {
    const enableBtn = dom.btnEnableAll;
    const enableLabel = dom.btnEnableAllLabel;
    const disableBtn = dom.btnToggleAll;
    const disableLabel = dom.btnToggleAllLabel;
    const { noun, scoped } = getToggleAllScope();
    const enabledCount = scoped.filter((it) => it.enabled).length;
    const disabledCount = scoped.length - enabledCount;
    const suffix = noun === "all" ? "all" : `all ${noun}`;

    if (enableBtn && enableLabel) {
      enableBtn.disabled = disabledCount === 0 || state.toggleAllBusy;
      enableLabel.textContent = state.toggleAllBusy && state.toggleAllDir === true
        ? "Enabling..."
        : `Enable ${suffix}`;
      enableBtn.title = disabledCount > 0
        ? `Enable ${disabledCount} inactive ${noun === "all" ? "item(s)" : noun} in one click`
        : `Every ${noun === "all" ? "item" : noun} is already enabled`;
    }

    if (disableBtn && disableLabel) {
      disableBtn.dataset.toggleAll = "false";
      disableBtn.disabled = enabledCount === 0 || state.toggleAllBusy;
      disableBtn.classList.add("btn-danger-ghost");
      disableLabel.textContent = state.toggleAllBusy && state.toggleAllDir === false
        ? "Disabling..."
        : state.pendingToggleAll
          ? "Click again to confirm"
          : `Disable ${suffix}`;
      disableBtn.title = enabledCount > 0
        ? `Disable ${enabledCount} active ${noun === "all" ? "item(s)" : noun} in one click`
        : `No active ${noun === "all" ? "items" : noun} to disable`;
    }
  }

  function resetToggleAllConfirm() {
    if (state.toggleAllConfirmTimer) {
      clearTimeout(state.toggleAllConfirmTimer);
      state.toggleAllConfirmTimer = 0;
    }
    state.pendingToggleAll = false;
    updateToggleAllButton();
  }

  async function handleToggleAll(wantEnable = false) {
    const { kind, kinds, noun, scoped } = getToggleAllScope();
    if (state.toggleAllBusy || scoped.length === 0) return;
    const targetCount = scoped.filter((it) => Boolean(it.enabled) !== wantEnable).length;
    if (targetCount === 0) return;

    if (!wantEnable && !state.pendingToggleAll) {
      state.pendingToggleAll = true;
      updateToggleAllButton();
      state.toggleAllConfirmTimer = window.setTimeout(() => {
        state.pendingToggleAll = false;
        state.toggleAllConfirmTimer = 0;
        updateToggleAllButton();
      }, 4000);
      showToast({
        title: `Disable ${noun === "all" ? "every item" : `all ${noun}`}?`,
        detail: `Click "Click again to confirm" to turn off ${targetCount} active item${targetCount === 1 ? "" : "s"}. Nothing is deleted.`,
        type: "info",
        duration: 4000,
      });
      return;
    }
    if (state.toggleAllConfirmTimer) {
      clearTimeout(state.toggleAllConfirmTimer);
      state.toggleAllConfirmTimer = 0;
    }
    state.pendingToggleAll = false;
    state.toggleAllBusy = true;
    state.toggleAllDir = wantEnable;
    updateToggleAllButton();
    try {
      const body = kinds.length ? { enabled: wantEnable, kinds } : { enabled: wantEnable };
      const data = await apiRequest("/api/toggle-all", {
        method: "POST",
        body,
      });
      for (const item of state.items) {
        if (kind === "all" || normalizeKind(item.kind) === kind) {
          item.enabled = wantEnable;
        }
      }
      showToast({
        title: wantEnable
          ? `${noun === "all" ? "All items" : `All ${noun}`} enabled`
          : `${noun === "all" ? "All items" : `All ${noun}`} disabled`,
        detail: `${data.updated || targetCount} item${(data.updated || targetCount) === 1 ? "" : "s"} updated in manifest — run Sync to push to your agents.`,
        type: "success",
        duration: 4200,
      });
      renderStatusAndCounts();
      renderInstalledView();
      renderMcpsView();
      syncDrawerToggleWithState();
      if (typeof renderAgentsView === "function") renderAgentsView();
    } catch (err) {
      showToast({
        title: "Failed to update items",
        detail: err.rawMessage || err.message,
        type: "error",
      });
    } finally {
      state.toggleAllBusy = false;
      state.toggleAllDir = null;
      updateToggleAllButton();
    }
  }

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
  // Smart Install & Target Agent Picker Modal
  // ------------------------------------------------------------------------
  function openInstallModal(rawSource, meta = {}) {
    const m = state.targetModal;
    const detected = detectedTargetSet();
    m.open = true;
    m.mode = "install";
    m.source = String(rawSource || "").trim();
    m.kind = meta.kind || "skill";
    m.id = meta.id || m.source;
    m.name = meta.name || meta.id || m.source;
    m.description = meta.description || "";
    m.fromDirectBar = Boolean(meta.fromDirectBar);
    m.scope = state.status && state.status.is_global_manifest ? "global" : "project";
    m.targetMode = "all";
    m.selectedTargets = new Set(detected.size > 0 ? detected : ["harness", "codex", "claude", "opencode"]);
    m.syncNow = true;
    m.busy = false;
    m.error = "";
    renderTargetModal();
    if (!state.agentsLoaded && !state.agentsLoading) {
      loadDetectedAgents({ silent: true }).then(() => {
        if (state.targetModal.open) renderTargetModal();
      });
    }
  }

  function openEditTargetsModal(kind, id) {
    const item = state.items.find(
      (it) => normalizeKind(it.kind) === normalizeKind(kind) && it.id === id
    );
    if (!item) return;
    const m = state.targetModal;
    const current = Array.isArray(item.targets) ? item.targets.filter(Boolean) : [];
    const detected = detectedTargetSet();
    m.open = true;
    m.mode = "edit";
    m.source = item.source || "";
    m.kind = normalizeKind(item.kind);
    m.id = item.id;
    m.name = item.id;
    m.description = item.description || "";
    m.fromDirectBar = false;
    m.scope = state.status && state.status.is_global_manifest ? "global" : "project";
    m.targetMode = current.length === 0 ? "all" : "specific";
    m.selectedTargets = new Set(current.length > 0 ? current : detected);
    m.syncNow = true;
    m.busy = false;
    m.error = "";
    renderTargetModal();
  }

  function closeTargetModal() {
    if (!state.targetModal.open) return;
    state.targetModal.open = false;
    state.targetModal.busy = false;
    state.targetModal.error = "";
    if (dom.targetModalBackdrop) dom.targetModalBackdrop.hidden = true;
  }

  function renderTargetModal() {
    if (!dom.targetModalBackdrop) return;
    const m = state.targetModal;
    dom.targetModalBackdrop.hidden = !m.open;
    if (!m.open) return;

    const isInstall = m.mode === "install";
    dom.targetModalBadge.textContent = kindLabel(normalizeKind(m.kind));
    dom.targetModalTitle.textContent = isInstall
      ? `Install ${m.name}`
      : `Target Agents for ${m.id}`;
    dom.targetModalSubtitle.textContent = isInstall ? m.source : `${kindLabel(normalizeKind(m.kind))} · ${m.id}`;
    dom.targetModalDesc.textContent = m.description || "";
    dom.targetModalDesc.hidden = !m.description;

    dom.targetModalScopeSection.hidden = !isInstall;
    dom.targetModalAgentsLabel.textContent = isInstall ? "2. Target agents" : "Target agents";

    dom.targetModal.querySelectorAll("[data-modal-scope]").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.dataset.modalScope === m.scope);
    });
    dom.targetModal.querySelectorAll("[data-modal-target-mode]").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.dataset.modalTargetMode === m.targetMode);
    });

    dom.targetSpecificCountPill.textContent = `${m.selectedTargets.size} selected`;
    dom.targetAgentPicker.hidden = m.targetMode !== "specific";

    const detected = detectedTargetSet();
    dom.targetAgentGrid.innerHTML = SYNC_PROVIDERS.map((p) => {
      const checked = m.selectedTargets.has(p.id);
      const isDet = detected.has(p.id);
      return `<button type="button" class="target-agent-chip ${checked ? "is-selected" : ""} ${isDet ? "is-detected" : ""}" data-modal-agent="${escapeHtml(p.id)}" title="${escapeHtml(`${p.name}: ${p.skills} · ${p.mcps}`)}">
        <span class="target-agent-monogram mono">${escapeHtml(p.monogram)}</span>
        <span class="target-agent-name">${escapeHtml(p.name)}</span>
        ${isDet ? '<span class="status-dot is-live" aria-label="Detected"></span>' : ""}
      </button>`;
    }).join("");

    dom.targetModalSyncNow.checked = m.syncNow;
    dom.targetModalError.textContent = m.error;
    dom.targetModalError.hidden = !m.error;

    const actionWord = isInstall
      ? m.syncNow
        ? "Install & Sync"
        : "Install"
      : m.syncNow
      ? "Save & Sync"
      : "Save Targets";
    setButtonLoading(dom.btnTargetModalConfirm, m.busy, m.busy ? "Applying..." : actionWord);
    if (!m.busy && dom.targetModalConfirmLabel) {
      dom.targetModalConfirmLabel.textContent = actionWord;
    }
    dom.btnTargetModalCancel.disabled = m.busy;
  }

  async function confirmTargetModal() {
    const m = state.targetModal;
    if (m.busy) return;
    if (m.targetMode === "specific" && m.selectedTargets.size === 0) {
      m.error = "Select at least one agent, or switch back to 'All Agents (Global)'.";
      renderTargetModal();
      return;
    }
    const targets = m.targetMode === "specific" ? Array.from(m.selectedTargets) : [];
    m.busy = true;
    m.error = "";
    renderTargetModal();

    try {
      if (m.mode === "install") {
        const ok = await installPackage(m.source, {
          fromDirectBar: m.fromDirectBar,
          scope: m.scope,
          targets,
          syncNow: m.syncNow,
        });
        if (ok) {
          closeTargetModal();
        } else {
          m.busy = false;
          renderTargetModal();
        }
      } else {
        const data = await apiRequest("/api/item/targets", {
          method: "POST",
          body: { kind: m.kind, id: m.id, targets, sync_now: m.syncNow },
        });
        const synced = Array.isArray(data.synced_targets) ? data.synced_targets : [];
        showToast({
          title: `Updated targets for ${m.id}`,
          detail:
            targets.length === 0
              ? synced.length
                ? `All agents · synced ${synced.join(", ")}`
                : "Set to All agents (Global)"
              : synced.length
              ? `Targets: ${targets.join(", ")} · synced ${synced.join(", ")}`
              : `Targets: ${targets.join(", ")}`,
          type: "success",
        });
        closeTargetModal();
        await loadWorkspaceData({ silent: true });
      }
    } catch (err) {
      m.busy = false;
      m.error = err.rawMessage || err.message;
      renderTargetModal();
    }
  }

  async function handleRemoveItem(kind, id) {
    const key = itemKey(kind, id);
    if (state.removingKeys.has(key)) return;
    if (state.armedRemoveKey !== key) {
      state.armedRemoveKey = key;
      clearTimeout(state.armedRemoveTimer);
      state.armedRemoveTimer = setTimeout(() => {
        if (state.armedRemoveKey === key) {
          state.armedRemoveKey = "";
          renderInstalledView();
        }
      }, 3200);
      renderInstalledView();
      return;
    }
    state.armedRemoveKey = "";
    clearTimeout(state.armedRemoveTimer);
    state.removingKeys.add(key);
    renderInstalledView();
    try {
      await apiRequest("/api/remove", { method: "POST", body: { kind, id } });
      showToast({
        title: `Removed ${id}`,
        detail: "Removed from manifest. Run Sync to clean agent directories.",
        type: "info",
      });
      if (state.drawer.open && state.drawer.id === id) closeInspector();
      await loadWorkspaceData({ silent: true });
    } catch (err) {
      showToast({
        title: `Failed to remove ${id}`,
        detail: err.rawMessage || err.message,
        type: "error",
      });
    } finally {
      state.removingKeys.delete(key);
      renderInstalledView();
    }
  }

  // ------------------------------------------------------------------------
  // Install Action (Direct GitHub Bar & Explore Modal)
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
      const reqBody = { source };
      if (options.scope) reqBody.scope = options.scope;
      if (Array.isArray(options.targets) && options.targets.length > 0) reqBody.targets = options.targets;
      if (options.syncNow) reqBody.sync_now = true;

      const data = await apiRequest("/api/add", {
        method: "POST",
        body: reqBody,
      });

      const fileCount = typeof data.file_count === "number" ? data.file_count : 1;
      const isMcpConfig =
        data.strategy === "mcp-config" ||
        (normalizeKind(data.kind) === "mcp" && fileCount === 0);
      const syncedTargets = Array.isArray(data.synced_targets) ? data.synced_targets : [];
      const syncSuffix = syncedTargets.length
        ? ` · synced to ${syncedTargets.map(providerNameById).join(", ")}`
        : "";
      const summary = isMcpConfig
        ? `${data.id || source} (MCP server configured in manifest)${syncSuffix}`
        : `${data.id || source} (${data.kind || "package"}, ${fileCount} file${
            fileCount === 1 ? "" : "s"
          })${syncSuffix}`;

      showToast({
        title: `Installed ${data.id || source}`,
        detail: isMcpConfig
          ? `MCP server added to ${data.scope === "global" ? "global.yaml" : "manifest"}${syncSuffix}`
          : `${fileCount} file${fileCount === 1 ? "" : "s"} saved${
              data.git_ref ? ` @ ${data.git_ref}` : ""
            }${syncSuffix}`,
        type: "success",
        duration: 5000,
      });

      if (options.fromDirectBar) {
        dom.githubInstallInput.value = "";
        dom.githubInstallFeedback.className = "install-feedback mono is-success";
        dom.githubInstallFeedback.textContent = `✓ Installed ${summary}${
          !isMcpConfig && data.dest_dir ? ` -> ${data.dest_dir}` : ""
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
    state.autoUpdateAttempted = true;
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
        if (count > 0) {
          dom.badgeExplore.textContent = String(count);
        }
        showToast({
          title: "Registry updated",
          detail: `${count} package${count === 1 ? "" : "s"} indexed from ${
            data.source_url || "registry"
          }`,
          type: "success",
        });
      }

      // Always refresh cached registry results and categories after update
      await loadExploreSearch(state.exploreQuery);
      await loadExploreCategories();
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

  // ------------------------------------------------------------------------
  // App Self-Update (Sweat Hub / Harness binaries via sweat-fetcher)
  // ------------------------------------------------------------------------
  function setAppUpdateButton(mode, label) {
    if (!dom.btnAppUpdate) return;
    dom.btnAppUpdate.disabled = mode === "busy";
    dom.btnAppUpdate.classList.toggle("is-available", mode === "available");
    dom.btnAppUpdate.classList.toggle("is-up-to-date", mode === "current");
    const icon = dom.btnAppUpdate.querySelector(".spin-target");
    if (icon) icon.classList.toggle("is-spinning", mode === "busy");
    if (dom.btnAppUpdateLabel) dom.btnAppUpdateLabel.textContent = label;
  }

  async function handleAppUpdate() {
    if (state.appUpdateBusy) return;
    state.appUpdateBusy = true;
    setAppUpdateButton("busy", "Checking...");
    try {
      const info = await apiRequest("/api/app/update/check");
      state.appUpdateInfo = info;
      if (!info || !info.available) {
        setAppUpdateButton("current", "Up to date");
        showToast({
          title: "Sweat Hub is up to date",
          detail: `You are running v${info ? info.current_version : state.status?.version || "?"}.`,
          type: "info",
        });
        return;
      }

      setAppUpdateButton("available", `Update to ${info.latest_version}`);
      const sizeMb = info.size ? ` (${(info.size / 1048576).toFixed(1)} MB)` : "";
      const notes = String(info.notes || "").trim();
      const preview = notes.length > 600 ? `${notes.slice(0, 600)}...` : notes;
      const ok = window.confirm(
        `A new Sweat Hub release is available: ${info.latest_version} (you have v${info.current_version}).${sizeMb}\n\n` +
          `${preview ? `${preview}\n\n` : ""}` +
          `Install into ${info.install_dir}?\n\n` +
          `Binaries are replaced on disk and the app must be restarted. Open files and settings are kept.`
      );
      if (!ok) {
        setAppUpdateButton("available", `Update to ${info.latest_version}`);
        return;
      }

      state.appUpdateBusy = true;
      setAppUpdateButton("busy", "Updating...");
      const result = await apiRequest("/api/app/update/apply", {
        method: "POST",
        body: { confirm: true },
      });
      const names = Array.isArray(result.updated_binaries) ? result.updated_binaries.join(", ") : "";
      setAppUpdateButton("current", "Restart needed");
      showToast({
        title: `Updated to v${result.installed_version}`,
        detail: `Replaced: ${names || "binaries"} in ${result.install_dir}. Restart Sweat Hub to use the new version.`,
        type: "success",
        duration: 9000,
      });
    } catch (err) {
      setAppUpdateButton("idle", "Update App");
      showToast({
        title: "App update failed",
        detail: err.rawMessage || err.message,
        type: "error",
        duration: 7000,
      });
    } finally {
      state.appUpdateBusy = false;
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
    const total = state.agentsTotalTargets || SYNC_PROVIDERS.length;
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
              ? "None of the 13 supported coding agents were found in local project or global home directories. Install an agent (or run one once so it creates its config folder) and scan again, or use Sync to write to any target anyway."
              : "No coding agent matches the current filter or search query. Clear the filter to see every detected agent."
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
    const defaultIcon = btn.querySelector(
      ".install-default-icon, .sync-default-icon, .run-default-icon, .probe-default-icon, .forge-default-icon, .image-default-icon"
    );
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
          ${(() => {
            const p = providerPathsForScope(provider);
            return `
          <li title="Instructions: ${escapeHtml(p.instructions)}">
            <span class="target-role">Rules</span>
            <span class="target-path">${escapeHtml(p.instructions)}</span>
          </li>
          <li title="Skills: ${escapeHtml(p.skills)}">
            <span class="target-role">Skills</span>
            <span class="target-path">${escapeHtml(p.skills)}</span>
          </li>
          <li title="MCP Config: ${escapeHtml(p.mcps)}">
            <span class="target-role">MCP</span>
            <span class="target-path">${escapeHtml(p.mcps)}</span>
          </li>`;
          })()}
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
  // Harness View: Telemetry, Failover Timeline, Probing, Forge & Image Studio
  // ------------------------------------------------------------------------
  function parseAttemptsJson(raw) {
    if (Array.isArray(raw)) return raw;
    if (typeof raw !== "string" || !raw.trim()) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function classifyHarnessStatus(rawStatus) {
    const s = String(rawStatus || "").toLowerCase().trim();
    if (!s) return "neutral";
    if (["completed", "ok", "success", "succeeded", "done"].includes(s)) {
      return "completed";
    }
    if (
      s.includes("rate_limit") ||
      s.includes("quota") ||
      s.includes("timeout") ||
      s.includes("timed_out") ||
      s.includes("overload") ||
      s === "skipped" ||
      s === "partial"
    ) {
      return "warn";
    }
    if (
      s.includes("fail") ||
      s.includes("error") ||
      s.includes("unavailable") ||
      s.includes("abort") ||
      s.includes("crash") ||
      s.includes("denied")
    ) {
      return "failed";
    }
    return "neutral";
  }

  function formatDurationMs(ms) {
    if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return "";
    if (ms < 1000) return `${Math.round(ms)}ms`;
    const secs = ms / 1000;
    return `${secs.toFixed(secs >= 10 ? 1 : 2)}s`;
  }

  function formatBytes(bytes) {
    if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function formatTimestamp(rawTs) {
    if (rawTs === undefined || rawTs === null || rawTs === "") return "—";
    if (typeof rawTs === "number" && Number.isFinite(rawTs)) {
      const ms = rawTs < 1e12 ? rawTs * 1000 : rawTs;
      const d = new Date(ms);
      if (!Number.isNaN(d.getTime())) {
        return d.toISOString().replace("T", " ").slice(0, 19);
      }
      return String(rawTs);
    }
    const str = String(rawTs).trim();
    if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
      return str.replace("T", " ").replace(/Z$/, "").slice(0, 19);
    }
    return str;
  }

  function normalizeModelList(rawModels) {
    if (!Array.isArray(rawModels)) return [];
    const seen = new Set();
    const out = [];
    for (const entry of rawModels) {
      const id =
        typeof entry === "string"
          ? entry.trim()
          : String((entry && (entry.id || entry.model_id || entry.model || entry.name)) || "").trim();
      if (id && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    return out;
  }

  function countDiffStats(diffText) {
    const lines = String(diffText || "").split(/\r?\n/);
    let added = 0;
    let removed = 0;
    for (const line of lines) {
      if (line.startsWith("+") && !line.startsWith("+++")) added += 1;
      else if (line.startsWith("-") && !line.startsWith("---")) removed += 1;
    }
    return { added, removed };
  }

  function renderGitDiffHtml(diffText) {
    const lines = String(diffText || "").replace(/\r\n?/g, "\n").split("\n");
    return lines
      .map((line) => {
        let cls = "";
        if (
          line.startsWith("diff --git") ||
          line.startsWith("index ") ||
          line.startsWith("--- ") ||
          line.startsWith("+++ ")
        ) {
          cls = "is-meta";
        } else if (line.startsWith("@@")) {
          cls = "is-hunk";
        } else if (line.startsWith("+")) {
          cls = "is-add";
        } else if (line.startsWith("-")) {
          cls = "is-del";
        }
        return `<span class="diff-line ${cls}">${escapeHtml(line)}</span>`;
      })
      .join("");
  }

  function normalizeHarnessRun(raw) {
    const r = raw || {};
    return {
      id: String(r.id || r.run_id || `run-${Date.now()}`),
      prompt: String(r.prompt || ""),
      status: String(r.status || "unknown"),
      winner_worker: String(r.winner_worker || ""),
      attempts_json:
        typeof r.attempts_json === "string"
          ? r.attempts_json
          : Array.isArray(r.attempts_json)
            ? JSON.stringify(r.attempts_json)
            : Array.isArray(r.attempts)
              ? JSON.stringify(r.attempts)
              : "[]",
      git_diff: String(r.git_diff || ""),
      output: String(r.output || ""),
      created_at: r.created_at || "",
    };
  }

  function setHarnessRefreshSpinning(isSpinning) {
    if (!dom.btnHarnessRefresh) return;
    dom.btnHarnessRefresh.disabled = isSpinning;
    const icon = dom.btnHarnessRefresh.querySelector(".spin-target");
    const label = dom.btnHarnessRefresh.querySelector(".btn-label");
    if (icon) icon.classList.toggle("is-spinning", isSpinning);
    if (label) label.textContent = isSpinning ? "Refreshing..." : "Refresh";
  }

  async function loadHarnessRuns(options = {}) {
    try {
      const data = await apiRequest("/api/harness/runs?limit=20");
      const runs = Array.isArray(data && data.runs) ? data.runs.map(normalizeHarnessRun) : [];
      state.harness.runs = runs;
      state.harness.runsLoaded = true;
      state.harness.runsError = null;
      return true;
    } catch (err) {
      state.harness.runsError = err.rawMessage || err.message;
      if (!options.silent) {
        showToast({
          title: "Failed to load harness runs",
          detail: state.harness.runsError,
          type: "error",
        });
      }
      return false;
    }
  }

  async function loadHarnessRouters(options = {}) {
    try {
      const data = await apiRequest("/api/harness/routers");
      state.harness.routers = Array.isArray(data && data.routers) ? data.routers : [];
      state.harness.workers = Array.isArray(data && data.workers) ? data.workers : [];
      state.harness.imageWorkers = Array.isArray(data && data.image_workers)
        ? data.image_workers
        : [];
      state.harness.defaultImageWorker = String((data && data.default_image_worker) || "");
      state.harness.enableImageTool = Boolean(data && data.enable_image_tool);
      state.harness.defaultChain = Array.isArray(data && data.default_chain)
        ? data.default_chain.map((w) => String(w)).filter(Boolean)
        : [];
      state.harness.routersLoaded = true;
      state.harness.routersError = null;
      return true;
    } catch (err) {
      state.harness.routersError = err.rawMessage || err.message;
      if (!options.silent) {
        showToast({
          title: "Failed to load harness routers",
          detail: state.harness.routersError,
          type: "error",
        });
      }
      return false;
    }
  }

  async function loadHarnessProfiles(options = {}) {
    try {
      const data = await apiRequest("/api/harness/profiles");
      state.harness.profiles = Array.isArray(data && data.profiles) ? data.profiles : [];
      state.harness.profilesLoaded = true;
      state.harness.profilesError = null;
      return true;
    } catch (err) {
      state.harness.profilesError = err.rawMessage || err.message;
      if (!options.silent) {
        showToast({
          title: "Failed to load instruction profiles",
          detail: state.harness.profilesError,
          type: "error",
        });
      }
      return false;
    }
  }

  async function loadHarnessData(options = {}) {
    const seq = ++harnessRequestSeq;
    state.harness.loading = true;
    setHarnessRefreshSpinning(true);

    if (!state.harness.loaded && !options.silent) {
      renderHarnessView();
    }

    await Promise.allSettled([
      loadHarnessRuns({ silent: options.silent }),
      loadHarnessRouters({ silent: options.silent }),
      loadHarnessProfiles({ silent: options.silent }),
    ]);

    if (seq !== harnessRequestSeq) return;

    state.harness.loaded = true;
    state.harness.loading = false;
    setHarnessRefreshSpinning(false);
    renderHarnessView();

    if (options.announceToast) {
      showToast({
        title: "Harness telemetry refreshed",
        detail: `${state.harness.runs.length} run${
          state.harness.runs.length === 1 ? "" : "s"
        } · ${state.harness.routers.length} router${
          state.harness.routers.length === 1 ? "" : "s"
        } · ${state.harness.profiles.length} profile${
          state.harness.profiles.length === 1 ? "" : "s"
        }`,
        type: "info",
        duration: 2800,
      });
    }
  }

  function switchHarnessSubtab(tabName) {
    if (!dom.harnessPanels[tabName]) return;
    state.harness.subtab = tabName;

    Object.entries(dom.harnessPanels).forEach(([key, panel]) => {
      if (panel) panel.hidden = key !== tabName;
    });

    if (dom.harnessSubtabs) {
      dom.harnessSubtabs.querySelectorAll("[data-harness-tab]").forEach((btn) => {
        const active = btn.dataset.harnessTab === tabName;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
    }
  }

  function setHarnessRunsFilter(filter) {
    state.harness.runsFilter = filter;
    if (dom.harnessRunsFilters) {
      dom.harnessRunsFilters.querySelectorAll(".filter-pill").forEach((pill) => {
        const active = pill.dataset.runsFilter === filter;
        pill.classList.toggle("is-active", active);
        pill.setAttribute("aria-selected", active ? "true" : "false");
      });
    }
    renderHarnessRuns();
  }

  function setHarnessProfilesFilter(filter) {
    state.harness.profilesFilter = filter;
    if (dom.harnessProfilesFilters) {
      dom.harnessProfilesFilters.querySelectorAll(".filter-pill").forEach((pill) => {
        const active = pill.dataset.profilesFilter === filter;
        pill.classList.toggle("is-active", active);
        pill.setAttribute("aria-selected", active ? "true" : "false");
      });
    }
    renderHarnessProfiles();
  }

  function renderHarnessMetricsAndTabs() {
    const runCount = state.harness.runs.length;
    const workerCount = state.harness.workers.length;
    const routerCount = state.harness.routers.length;
    const profileCount = state.harness.profiles.length;
    const imageCount = state.harness.imageHistory.length || state.harness.imageWorkers.length;

    if (dom.badgeHarness) {
      dom.badgeHarness.textContent = String(runCount);
    }
    if (dom.harnessMetricRuns) dom.harnessMetricRuns.textContent = String(runCount);
    if (dom.harnessMetricWorkers) dom.harnessMetricWorkers.textContent = String(workerCount);
    if (dom.harnessMetricRouters) dom.harnessMetricRouters.textContent = String(routerCount);
    if (dom.harnessMetricProfiles) dom.harnessMetricProfiles.textContent = String(profileCount);

    if (dom.harnessSubtabs) {
      const tabCounts = {
        timeline: runCount,
        routers: routerCount,
        forge: profileCount,
        images: imageCount,
      };
      Object.entries(tabCounts).forEach(([tab, val]) => {
        const el = dom.harnessSubtabs.querySelector(`[data-harness-tab-count="${tab}"]`);
        if (el) el.textContent = String(val);
      });
    }

    if (dom.harnessRunChainHint) {
      if (state.harness.defaultChain.length > 0) {
        dom.harnessRunChainHint.textContent = `Chain: ${state.harness.defaultChain.join(" → ")}`;
      } else if (state.harness.workers.length > 0) {
        dom.harnessRunChainHint.textContent = `${state.harness.workers.length} worker${
          state.harness.workers.length === 1 ? "" : "s"
        } available`;
      } else {
        dom.harnessRunChainHint.textContent = "Configure workers in sweat.yaml to enable auto-failover";
      }
    }
  }

  function renderHarnessSelectors() {
    if (dom.harnessWorkerSelect) {
      const prevWorker = dom.harnessWorkerSelect.value;
      const workerOpts = [
        `<option value="">Auto (${
          state.harness.defaultChain.length
            ? `Default Chain · ${state.harness.defaultChain.length}`
            : "Default Chain"
        })</option>`,
        ...state.harness.workers.map((w) => {
          const detail = [w.worker_type, w.model || w.command].filter(Boolean).join(" · ");
          const label = detail ? `${w.id} (${detail})` : w.id;
          return `<option value="${escapeHtml(w.id)}">${escapeHtml(label)}</option>`;
        }),
      ];
      dom.harnessWorkerSelect.innerHTML = workerOpts.join("");
      if (prevWorker && state.harness.workers.some((w) => w.id === prevWorker)) {
        dom.harnessWorkerSelect.value = prevWorker;
      }
    }

    if (dom.harnessProfileSelect) {
      const prevProfile = dom.harnessProfileSelect.value;
      const profileOpts = [
        `<option value="">None</option>`,
        ...state.harness.profiles.map((p) => {
          const detail = [p.area, p.source].filter(Boolean).join(" · ");
          const label = detail ? `${p.name} (${detail})` : p.name;
          return `<option value="${escapeHtml(p.name)}">${escapeHtml(label)}</option>`;
        }),
      ];
      dom.harnessProfileSelect.innerHTML = profileOpts.join("");
      if (prevProfile && state.harness.profiles.some((p) => p.name === prevProfile)) {
        dom.harnessProfileSelect.value = prevProfile;
      }
    }

    if (dom.harnessImageWorker) {
      const prevImgWorker = dom.harnessImageWorker.value;
      const defaultLabel = state.harness.defaultImageWorker
        ? `Default (${state.harness.defaultImageWorker})`
        : "Default Worker";
      const imgOpts = [
        `<option value="">${escapeHtml(defaultLabel)}</option>`,
        ...state.harness.imageWorkers.map((iw) => {
          const detail = [iw.provider || iw.worker_type, iw.model].filter(Boolean).join(" · ");
          const label = detail ? `${iw.id} (${detail})` : iw.id;
          return `<option value="${escapeHtml(iw.id)}">${escapeHtml(label)}</option>`;
        }),
      ];
      dom.harnessImageWorker.innerHTML = imgOpts.join("");
      if (prevImgWorker && state.harness.imageWorkers.some((iw) => iw.id === prevImgWorker)) {
        dom.harnessImageWorker.value = prevImgWorker;
      }
    }
  }

  function renderFailoverChainNodes(run) {
    const attempts = parseAttemptsJson(run.attempts_json);
    if (attempts.length === 0) {
      if (!run.winner_worker) {
        return `<div class="failover-chain mono"><span class="model-chips-empty">No worker attempt trace recorded.</span></div>`;
      }
      const cls = classifyHarnessStatus(run.status);
      return `
        <div class="failover-chain mono" aria-label="Worker execution chain">
          <div class="failover-node is-${cls}">
            <div class="failover-node-top">
              <span class="failover-worker">${escapeHtml(run.winner_worker)}</span>
              <span class="failover-state">[${escapeHtml(run.status || "unknown")}]</span>
            </div>
          </div>
        </div>
      `;
    }

    const parts = [];
    attempts.forEach((att, idx) => {
      if (idx > 0) {
        parts.push(`<span class="failover-arrow" aria-hidden="true">→</span>`);
      }
      const worker = String(att.worker || att.worker_id || att.id || `attempt-${idx + 1}`);
      const status = String(att.status || (att.ok ? "completed" : "failed"));
      const errText = String(att.error || att.reason || "").trim();
      const durVal =
        typeof att.duration_ms === "number"
          ? att.duration_ms
          : typeof att.latency_ms === "number"
            ? att.latency_ms
            : null;
      const durStr = formatDurationMs(durVal);
      const cls = classifyHarnessStatus(status);

      parts.push(`
        <div class="failover-node is-${cls}" title="${escapeHtml(
          errText ? `${worker} [${status}]: ${errText}` : `${worker} [${status}]`
        )}">
          <div class="failover-node-top">
            <span class="failover-worker">${escapeHtml(worker)}</span>
            <span class="failover-state">[${escapeHtml(status)}]</span>
            ${durStr ? `<span class="failover-duration">${escapeHtml(durStr)}</span>` : ""}
          </div>
          ${errText ? `<div class="failover-error">${escapeHtml(errText)}</div>` : ""}
        </div>
      `);
    });

    return `<div class="failover-chain mono" aria-label="Failover attempt chain">${parts.join("")}</div>`;
  }

  function renderHarnessRunCard(run) {
    const statusClass = classifyHarnessStatus(run.status);
    const expanded = state.harness.expandedRuns[run.id] || { output: false, diff: false };
    const hasOutput = Boolean(run.output && run.output.trim());
    const hasDiff = Boolean(run.git_diff && run.git_diff.trim());
    const diffStats = hasDiff ? countDiffStats(run.git_diff) : null;
    const outputLines = hasOutput ? run.output.replace(/\r\n?/g, "\n").split("\n").length : 0;

    return `
      <article class="harness-run-card" data-run-id="${escapeHtml(run.id)}">
        <div class="run-card-head">
          <div class="run-card-meta-left">
            <span class="harness-status-pill is-${statusClass}">${escapeHtml(run.status || "unknown")}</span>
            ${
              run.winner_worker
                ? `<span class="run-winner-pill mono">winner: ${escapeHtml(run.winner_worker)}</span>`
                : ""
            }
            <span class="run-id-tag mono">${escapeHtml(run.id)}</span>
          </div>
          <span class="run-time-tag mono">${escapeHtml(formatTimestamp(run.created_at))}</span>
        </div>

        <p class="run-prompt-text">${escapeHtml(run.prompt || "(empty prompt)")}</p>

        ${renderFailoverChainNodes(run)}

        <div class="run-card-foot">
          <div class="run-expand-actions">
            <button
              type="button"
              class="btn btn-secondary btn-xs"
              data-toggle-run-section="output"
              data-run-id="${escapeHtml(run.id)}"
              aria-expanded="${expanded.output ? "true" : "false"}"
              ${hasOutput ? "" : "disabled"}
            >
              <span>${expanded.output ? "Hide Output" : "Output"}</span>
              ${hasOutput ? `<span class="pill-count">${outputLines}L</span>` : ""}
            </button>

            <button
              type="button"
              class="btn btn-secondary btn-xs"
              data-toggle-run-section="diff"
              data-run-id="${escapeHtml(run.id)}"
              aria-expanded="${expanded.diff ? "true" : "false"}"
              ${hasDiff ? "" : "disabled"}
            >
              <span>${expanded.diff ? "Hide Git Diff" : "Git Diff"}</span>
              ${
                diffStats
                  ? `<span class="pill-count">+${diffStats.added}/-${diffStats.removed}</span>`
                  : ""
              }
            </button>
          </div>

          <button
            type="button"
            class="btn btn-ghost btn-xs"
            data-reuse-prompt="${escapeHtml(run.prompt)}"
            title="Load prompt into Execute form"
          >Reuse Prompt</button>
        </div>

        ${
          expanded.output && hasOutput
            ? `
            <div class="run-drawer-pane">
              <div class="run-drawer-pane-head mono">
                <span>WORKER OUTPUT</span>
                <button type="button" class="btn btn-ghost btn-xs" data-copy-run-field="output" data-run-id="${escapeHtml(run.id)}">Copy Output</button>
              </div>
              <pre class="run-code-pre mono">${escapeHtml(run.output)}</pre>
            </div>
          `
            : ""
        }

        ${
          expanded.diff && hasDiff
            ? `
            <div class="run-drawer-pane">
              <div class="run-drawer-pane-head mono">
                <span>GIT DIFF (+${diffStats.added} / -${diffStats.removed})</span>
                <button type="button" class="btn btn-ghost btn-xs" data-copy-run-field="diff" data-run-id="${escapeHtml(run.id)}">Copy Diff</button>
              </div>
              <pre class="run-code-pre mono">${renderGitDiffHtml(run.git_diff)}</pre>
            </div>
          `
            : ""
        }
      </article>
    `;
  }

  function renderHarnessRuns() {
    if (!dom.harnessRunsList) return;

    if (!state.harness.runsLoaded && state.harness.loading) {
      dom.harnessRunsList.innerHTML = Array.from({ length: 3 })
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

    if (state.harness.runsError && !state.harness.runsLoaded) {
      dom.harnessRunsList.innerHTML = `
        <div class="empty-state">
          <h3 class="empty-title">Unable to load harness runs</h3>
          <p class="empty-desc">${escapeHtml(state.harness.runsError)}</p>
          <button type="button" class="btn btn-primary" data-empty-action="refresh-harness">Retry</button>
        </div>
      `;
      return;
    }

    const needle = state.harness.runsQuery.trim().toLowerCase();
    const filtered = state.harness.runs.filter((run) => {
      const cls = classifyHarnessStatus(run.status);
      if (state.harness.runsFilter === "completed" && cls !== "completed") return false;
      if (state.harness.runsFilter === "failed" && cls === "completed") return false;
      if (!needle) return true;
      const hay = [
        run.id,
        run.prompt,
        run.status,
        run.winner_worker,
        run.attempts_json,
        run.output,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });

    if (dom.harnessRunsCount) {
      dom.harnessRunsCount.textContent = `${filtered.length} run${filtered.length === 1 ? "" : "s"}`;
    }

    if (state.harness.runs.length === 0) {
      dom.harnessRunsList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
            </svg>
          </div>
          <h3 class="empty-title">No harness runs recorded yet</h3>
          <p class="empty-desc">Execute a task above to watch live failover chains, worker latency, output, and captured <span class="mono">git diff</span> telemetry.</p>
        </div>
      `;
      return;
    }

    if (filtered.length === 0) {
      dom.harnessRunsList.innerHTML = `
        <div class="empty-state">
          <h3 class="empty-title">No matching runs</h3>
          <p class="empty-desc">Adjust the status filter or search query.</p>
          <button type="button" class="btn btn-secondary" data-empty-action="clear-harness-runs-filters">Reset Filters</button>
        </div>
      `;
      return;
    }

    dom.harnessRunsList.innerHTML = filtered.map(renderHarnessRunCard).join("");
  }

  function getMergedRouterEntries() {
    const map = new Map();

    for (const r of state.harness.routers) {
      const id = String(r.id || r.base_url || "router");
      map.set(id, {
        id,
        base_url: String(r.base_url || ""),
        api_key_env: String(r.api_key_env || ""),
        auto_discover_models: Boolean(r.auto_discover_models),
        configured: true,
        models: normalizeModelList(r.models),
        probe: state.harness.probeResults[id] || null,
      });
    }

    Object.entries(state.harness.probeResults).forEach(([key, res]) => {
      const rid = String((res && res.router_id) || key || "ad-hoc");
      if (map.has(rid)) {
        const existing = map.get(rid);
        existing.probe = res;
        const probedModels = normalizeModelList(res && res.models);
        if (probedModels.length > 0) {
          existing.models = normalizeModelList([...probedModels, ...existing.models]);
        }
      } else {
        map.set(rid, {
          id: rid,
          base_url: String((res && res.endpoint_used) || ""),
          api_key_env: String((res && res.api_key_env) || ""),
          auto_discover_models: false,
          configured: false,
          models: normalizeModelList(res && res.models),
          probe: res,
        });
      }
    });

    return Array.from(map.values());
  }

  function renderHarnessRouters() {
    if (dom.harnessChainCount) {
      const n = state.harness.defaultChain.length;
      dom.harnessChainCount.textContent = `${n} worker${n === 1 ? "" : "s"} in chain`;
    }

    if (dom.harnessDefaultChain) {
      if (state.harness.defaultChain.length === 0) {
        dom.harnessDefaultChain.innerHTML = `<span class="model-chips-empty mono">No default_chain configured in sweat.yaml.</span>`;
      } else {
        const workerById = new Map(state.harness.workers.map((w) => [w.id, w]));
        const chainHtml = [];
        state.harness.defaultChain.forEach((workerId, idx) => {
          if (idx > 0) {
            chainHtml.push(`<span class="failover-arrow" aria-hidden="true">→</span>`);
          }
          const info = workerById.get(workerId);
          const modelHint = info ? info.model || info.command || info.worker_type || "" : "";
          chainHtml.push(`
            <div class="chain-step-chip mono" title="${escapeHtml(modelHint || workerId)}">
              <span class="chain-step-index">#${idx + 1}</span>
              <span>${escapeHtml(workerId)}</span>
              ${modelHint ? `<span class="chain-step-model">${escapeHtml(modelHint)}</span>` : ""}
            </div>
          `);
        });
        dom.harnessDefaultChain.innerHTML = chainHtml.join("");
      }
    }

    if (dom.harnessWorkersList) {
      if (state.harness.workers.length === 0) {
        dom.harnessWorkersList.innerHTML = "";
      } else {
        dom.harnessWorkersList.innerHTML = state.harness.workers
          .map((w) => {
            const sub = w.model || w.command || w.base_url || "(default)";
            const routerTag = w.router ? `router: ${w.router}` : w.base_url || "";
            return `
              <div class="worker-mini-card">
                <div class="worker-mini-head">
                  <span class="worker-mini-id mono truncate" title="${escapeHtml(w.id)}">${escapeHtml(w.id)}</span>
                  <span class="kind-badge">${escapeHtml(w.worker_type || "worker")}</span>
                </div>
                <span class="worker-mini-detail mono truncate" title="${escapeHtml(sub)}">${escapeHtml(sub)}</span>
                ${
                  routerTag
                    ? `<span class="worker-mini-detail mono truncate" title="${escapeHtml(routerTag)}">${escapeHtml(routerTag)}</span>`
                    : ""
                }
              </div>
            `;
          })
          .join("");
      }
    }

    if (!dom.harnessRoutersGrid) return;

    if (!state.harness.routersLoaded && state.harness.loading) {
      dom.harnessRoutersGrid.innerHTML = Array.from({ length: 2 })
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

    const entries = getMergedRouterEntries();
    const needle = state.harness.modelsQuery.trim().toLowerCase();

    let totalVisibleModels = 0;
    const filteredCards = [];

    for (const router of entries) {
      const routerMetaMatch =
        !needle ||
        [
          router.id,
          router.base_url,
          router.api_key_env,
          router.probe && router.probe.endpoint_used,
          router.probe && router.probe.provider_format,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(needle);

      const matchingModels = needle
        ? router.models.filter((m) => m.toLowerCase().includes(needle))
        : router.models;

      if (!routerMetaMatch && matchingModels.length === 0) continue;

      const modelsToShow = needle && !routerMetaMatch ? matchingModels : matchingModels.length ? matchingModels : router.models;
      totalVisibleModels += modelsToShow.length;

      const isExpanded = state.harness.expandedRouterModels.has(router.id);
      const limit = isExpanded || needle ? modelsToShow.length : 40;
      const sliced = modelsToShow.slice(0, limit);
      const hiddenCount = modelsToShow.length - sliced.length;
      const isProbing = state.harness.probingRouters.has(router.id) || state.harness.probingAll;

      const probe = router.probe;
      const probeBadges = probe
        ? `
          <span class="meta-pill">${escapeHtml(probe.provider_format || "openai")}</span>
          <span class="meta-pill">${escapeHtml(
            typeof probe.model_count === "number" ? `${probe.model_count} discovered` : `${modelsToShow.length} models`
          )}</span>
        `
        : "";

      filteredCards.push(`
        <article class="router-card" data-router-card="${escapeHtml(router.id)}">
          <div class="router-card-head">
            <div class="item-identity">
              <div class="item-title-row">
                <h3 class="item-name mono" title="${escapeHtml(router.id)}">${escapeHtml(router.id)}</h3>
                <span class="kind-badge">${router.configured ? "ROUTER" : "AD-HOC"}</span>
                ${router.auto_discover_models ? `<span class="meta-pill">auto-discover</span>` : ""}
              </div>
              <div class="router-meta-row">
                ${router.api_key_env ? `<span class="meta-pill">env: ${escapeHtml(router.api_key_env)}</span>` : ""}
                ${probeBadges}
              </div>
            </div>
            ${
              router.configured
                ? `
                <button
                  type="button"
                  class="btn btn-secondary btn-xs"
                  data-probe-router-id="${escapeHtml(router.id)}"
                  ${isProbing ? "disabled" : ""}
                >
                  ${isProbing ? "Probing..." : "Probe"}
                </button>
              `
                : ""
            }
          </div>

          <div class="item-source-row mono" title="${escapeHtml((probe && probe.endpoint_used) || router.base_url)}">
            <span class="item-source-text">${escapeHtml(
              (probe && probe.endpoint_used) || router.base_url || "(no base_url)"
            )}</span>
          </div>

          <div class="model-chips-wrap mono">
            ${
              sliced.length > 0
                ? sliced
                    .map(
                      (m) => `
                      <button
                        type="button"
                        class="model-chip"
                        data-copy-text="${escapeHtml(m)}"
                        title="Click to copy model ID: ${escapeHtml(m)}"
                      >${escapeHtml(m)}</button>
                    `
                    )
                    .join("")
                : `<span class="model-chips-empty">No models cached yet. Click Probe to discover models with 0 tokens.</span>`
            }
          </div>

          ${
            hiddenCount > 0 || (isExpanded && modelsToShow.length > 40)
              ? `
              <div class="item-card-foot">
                <span class="meta-pill">${modelsToShow.length} model${modelsToShow.length === 1 ? "" : "s"}</span>
                <button
                  type="button"
                  class="btn btn-ghost btn-xs"
                  data-expand-router-models="${escapeHtml(router.id)}"
                >${isExpanded ? "Show Less" : `Show All (${modelsToShow.length})`}</button>
              </div>
            `
              : ""
          }
        </article>
      `);
    }

    if (dom.harnessModelsCount) {
      dom.harnessModelsCount.textContent = `${totalVisibleModels} model${
        totalVisibleModels === 1 ? "" : "s"
      }`;
    }

    if (entries.length === 0) {
      dom.harnessRoutersGrid.innerHTML = `
        <div class="empty-state">
          <h3 class="empty-title">No routers configured</h3>
          <p class="empty-desc">Declare routers in <span class="mono">sweat.yaml</span> or run an ad-hoc zero-token probe above against any OpenAI/Anthropic/Ollama compatible endpoint.</p>
        </div>
      `;
      return;
    }

    if (filteredCards.length === 0) {
      dom.harnessRoutersGrid.innerHTML = `
        <div class="empty-state">
          <h3 class="empty-title">No matching routers or models</h3>
          <p class="empty-desc">No router or discovered model matches <span class="mono">${escapeHtml(state.harness.modelsQuery)}</span>.</p>
          <button type="button" class="btn btn-secondary" data-empty-action="clear-harness-models-search">Clear Search</button>
        </div>
      `;
      return;
    }

    dom.harnessRoutersGrid.innerHTML = filteredCards.join("");
  }

  function formatPrettyJsonText(rawText) {
    const str = typeof rawText === "string" ? rawText : JSON.stringify(rawText || {}, null, 2);
    try {
      return JSON.stringify(JSON.parse(str), null, 2);
    } catch (_err) {
      return str;
    }
  }

  function renderForgedProfilePreview() {
    if (!dom.harnessForgePreview) return;
    const forged = state.harness.forgedPreview;
    const bundle = state.harness.publishBundle;
    if (!forged && !bundle) {
      dom.harnessForgePreview.hidden = true;
      return;
    }

    const activeName = (forged && forged.name) || (bundle && bundle.name) || "profile";
    const activePath = (forged && forged.path) || "";
    const activeContent = (forged && forged.content) || (bundle && bundle.markdown) || "";
    const hasBundleForActive = Boolean(bundle && bundle.name === activeName);
    const isExportingActive = Boolean(
      state.harness.exportingBundleName && state.harness.exportingBundleName === activeName
    );

    dom.harnessForgePreview.hidden = false;
    if (dom.harnessForgePreviewBadge) {
      dom.harnessForgePreviewBadge.textContent = hasBundleForActive ? "PR BUNDLE" : "FORGED";
    }
    if (dom.harnessForgePreviewName) {
      dom.harnessForgePreviewName.textContent = activeName;
    }
    if (dom.harnessForgePreviewPath) {
      dom.harnessForgePreviewPath.textContent = activePath;
      dom.harnessForgePreviewPath.title = activePath;
    }
    if (dom.harnessForgePreviewMode) {
      dom.harnessForgePreviewMode.hidden = !activeContent;
      dom.harnessForgePreviewMode.querySelectorAll("[data-forge-mode]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.forgeMode === state.harness.forgedPreviewMode);
      });
    }
    if (dom.btnHarnessForgeExportBundle) {
      dom.btnHarnessForgeExportBundle.disabled = Boolean(state.harness.exportingBundleName);
      dom.btnHarnessForgeExportBundle.textContent = isExportingActive
        ? "Exporting..."
        : "Export PR Bundle";
    }
    if (dom.btnHarnessForgeCopy) {
      dom.btnHarnessForgeCopy.disabled = !activeContent;
    }

    if (dom.harnessForgeBundle) {
      if (hasBundleForActive) {
        dom.harnessForgeBundle.hidden = false;
        if (dom.harnessForgeBundleJson) {
          dom.harnessForgeBundleJson.innerHTML = highlightJson(bundle.entry_json || "{}");
        }
        if (dom.harnessForgeBundleInstructions) {
          dom.harnessForgeBundleInstructions.textContent =
            bundle.pr_instructions ||
            "Open a pull request against shorastes/sweat-registry adding this entry to registry.json.";
        }
      } else {
        dom.harnessForgeBundle.hidden = true;
      }
    }

    if (dom.harnessForgePreviewBody) {
      if (!activeContent) {
        dom.harnessForgePreviewBody.hidden = true;
        dom.harnessForgePreviewBody.innerHTML = "";
      } else {
        dom.harnessForgePreviewBody.hidden = false;
        if (state.harness.forgedPreviewMode === "raw") {
          dom.harnessForgePreviewBody.innerHTML = `<pre class="code-viewer">${escapeHtml(activeContent)}</pre>`;
        } else {
          dom.harnessForgePreviewBody.innerHTML = `<article class="markdown-body">${renderMarkdown(
            activeContent
          )}</article>`;
        }
      }
    }
  }

  function renderHarnessProfiles() {
    renderForgedProfilePreview();
    if (!dom.harnessProfilesGrid) return;

    if (!state.harness.profilesLoaded && state.harness.loading) {
      dom.harnessProfilesGrid.innerHTML = Array.from({ length: 3 })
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

    const needle = state.harness.profilesQuery.trim().toLowerCase();
    const filtered = state.harness.profiles.filter((p) => {
      const src = String(p.source || "").toLowerCase();
      const isBuiltIn = src.includes("built");
      if (state.harness.profilesFilter === "builtin" && !isBuiltIn) return false;
      if (state.harness.profilesFilter === "local" && isBuiltIn) return false;
      if (!needle) return true;
      const hay = [p.name, p.source, p.area, p.path, p.description]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });

    if (dom.harnessProfilesCount) {
      dom.harnessProfilesCount.textContent = `${filtered.length} profile${
        filtered.length === 1 ? "" : "s"
      }`;
    }

    if (state.harness.profiles.length === 0) {
      dom.harnessProfilesGrid.innerHTML = `
        <div class="empty-state">
          <h3 class="empty-title">No instruction profiles found</h3>
          <p class="empty-desc">Use the Instruction Forge form above to synthesize a reusable profile into <span class="mono">~/.sweat/profiles/</span>.</p>
        </div>
      `;
      return;
    }

    if (filtered.length === 0) {
      dom.harnessProfilesGrid.innerHTML = `
        <div class="empty-state">
          <h3 class="empty-title">No matching profiles</h3>
          <p class="empty-desc">Adjust your source filter or search query.</p>
          <button type="button" class="btn btn-secondary" data-empty-action="clear-harness-profiles-filters">Reset Filters</button>
        </div>
      `;
      return;
    }

    dom.harnessProfilesGrid.innerHTML = filtered
      .map((profile) => {
        const src = String(profile.source || "local");
        const isBuiltIn = src.toLowerCase().includes("built");
        const area = String(profile.area || "general");
        const pathStr = String(profile.path || "");

        return `
          <article class="item-card">
            <div class="item-card-head">
              <div class="item-identity">
                <div class="item-title-row">
                  <h3 class="item-name mono" title="${escapeHtml(profile.name)}">${escapeHtml(profile.name)}</h3>
                  <span class="kind-badge">${escapeHtml(area)}</span>
                  <span class="meta-pill">${escapeHtml(isBuiltIn ? "built-in" : src)}</span>
                </div>
              </div>
            </div>

            <p class="item-card-desc ${profile.description ? "" : "is-empty"}">
              ${escapeHtml(profile.description || "Reusable harness instruction profile.")}
            </p>

            ${
              pathStr
                ? `
                <div class="item-source-row mono" title="${escapeHtml(pathStr)}">
                  <span class="item-source-text">${escapeHtml(pathStr)}</span>
                  <button
                    type="button"
                    class="agent-path-copy"
                    title="Copy profile path"
                    aria-label="Copy profile path ${escapeHtml(pathStr)}"
                    data-copy-text="${escapeHtml(pathStr)}"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect>
                      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path>
                    </svg>
                  </button>
                </div>
              `
                : ""
            }

            <div class="item-card-foot">
              <span class="meta-pill">${escapeHtml(isBuiltIn ? "Built-in" : "~/.sweat/profiles")}</span>
              <div class="profile-card-actions">
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  data-export-bundle="${escapeHtml(profile.name)}"
                  title="Export sweat-registry PR bundle for ${escapeHtml(profile.name)}"
                  ${state.harness.exportingBundleName ? "disabled" : ""}
                >${
                  state.harness.exportingBundleName === profile.name
                    ? "Exporting..."
                    : "Export PR Bundle"
                }</button>
                <button
                  type="button"
                  class="btn btn-secondary btn-sm"
                  data-use-profile="${escapeHtml(profile.name)}"
                >Use in Run</button>
                ${isBuiltIn ? "" : `<button type="button" class="btn btn-ghost btn-sm btn-danger-ghost" data-remove-agent="${escapeHtml(profile.name)}" title="Remove this custom agent">Remove</button>`}
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function buildImageViewUrl(relativePath) {
    const normalized = String(relativePath || "").replace(/\\/g, "/");
    return `/api/images/view?path=${encodeURIComponent(normalized)}`;
  }

  function renderHarnessImageStudio() {
    if (dom.harnessImageToolStatus) {
      const workerCount = state.harness.imageWorkers.length;
      const defaultW = state.harness.defaultImageWorker;
      const mcpFlag = state.harness.enableImageTool ? "MCP tool active" : "MCP tool opt-in";
      dom.harnessImageToolStatus.textContent =
        workerCount > 0
          ? `${workerCount} image worker${workerCount === 1 ? "" : "s"}${
              defaultW ? ` · default: ${defaultW}` : ""
            } · ${mcpFlag}`
          : `No image_workers configured in sweat.yaml · ${mcpFlag}`;
    }

    const active = state.harness.activeImage;
    if (dom.harnessImagePreviewPanel) {
      if (!active) {
        dom.harnessImagePreviewPanel.hidden = true;
      } else {
        const displayPath = active.relative_path || active.output_path || "";
        const imgUrl = buildImageViewUrl(displayPath);

        dom.harnessImagePreviewPanel.hidden = false;
        if (dom.harnessImagePreviewProvider) {
          dom.harnessImagePreviewProvider.textContent = String(active.provider || "IMAGE").toUpperCase();
        }
        if (dom.harnessImagePreviewModel) {
          dom.harnessImagePreviewModel.textContent = active.model || "—";
        }
        if (dom.harnessImagePreviewImg) {
          dom.harnessImagePreviewImg.src = imgUrl;
          dom.harnessImagePreviewImg.alt = active.prompt || "Generated image preview";
        }
        if (dom.harnessImageOpenLink) {
          dom.harnessImageOpenLink.href = imgUrl;
        }
        if (dom.harnessImagePreviewPath) {
          dom.harnessImagePreviewPath.textContent = displayPath || active.output_path || "—";
          dom.harnessImagePreviewPath.title = active.output_path || displayPath || "";
        }
        if (dom.harnessImagePreviewStats) {
          const statChips = [];
          if (active.mime_type) statChips.push(`<span class="meta-pill">${escapeHtml(active.mime_type)}</span>`);
          if (typeof active.bytes === "number") {
            statChips.push(`<span class="meta-pill">${escapeHtml(formatBytes(active.bytes))}</span>`);
          }
          if (active.aspect_ratio) {
            statChips.push(`<span class="meta-pill">${escapeHtml(active.aspect_ratio)}</span>`);
          }
          if (active.sha256) {
            statChips.push(
              `<span class="meta-pill" title="SHA-256: ${escapeHtml(active.sha256)}">sha256: ${escapeHtml(
                String(active.sha256).slice(0, 12)
              )}</span>`
            );
          }
          dom.harnessImagePreviewStats.innerHTML = statChips.join("");
        }
      }
    }

    if (!dom.harnessImageHistory) return;

    if (state.harness.imageHistory.length === 0) {
      const workersHint = state.harness.imageWorkers.length
        ? state.harness.imageWorkers
            .map((iw) => `${iw.id} (${iw.provider || iw.worker_type}${iw.output_dir ? ` -> ${iw.output_dir}` : ""})`)
            .join(", ")
        : "gemini, openai, or fal-ai image_workers in sweat.yaml";

      dom.harnessImageHistory.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2"></rect>
              <circle cx="9" cy="9" r="2"></circle>
              <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"></path>
            </svg>
          </div>
          <h3 class="empty-title">Ready to generate assets</h3>
          <p class="empty-desc">Generated assets render inline via <span class="mono">/api/images/view</span> and save inside your workspace. Configured: <span class="mono">${escapeHtml(workersHint)}</span>.</p>
        </div>
      `;
      return;
    }

    dom.harnessImageHistory.innerHTML = state.harness.imageHistory
      .map((entry, idx) => {
        const relPath = entry.relative_path || entry.output_path || "";
        const imgUrl = buildImageViewUrl(relPath);
        return `
          <article class="image-history-card">
            <img class="image-history-thumb" src="${escapeHtml(imgUrl)}" alt="${escapeHtml(entry.prompt || "Generated asset")}">
            <p class="image-history-caption" title="${escapeHtml(entry.prompt || "")}">${escapeHtml(
              entry.prompt || relPath
            )}</p>
            <div class="item-source-row mono" title="${escapeHtml(relPath)}">
              <span class="item-source-text">${escapeHtml(relPath)}</span>
            </div>
            <div class="item-card-foot">
              <button type="button" class="btn btn-ghost btn-xs" data-select-image-history="${idx}">Preview</button>
              <button type="button" class="btn btn-secondary btn-xs" data-copy-text="${escapeHtml(relPath)}">Copy Path</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderHarnessView() {
    renderHarnessMetricsAndTabs();
    renderHarnessSelectors();
    renderHarnessRuns();
    renderHarnessRouters();
    renderHarnessProfiles();
    renderHarnessImageStudio();
  }

  // ------------------------------------------------------------------------
  // Harness Actions (Run, Rollback, Probe, Forge, Image Generate)
  // ------------------------------------------------------------------------
  async function handleHarnessRunSubmit(e) {
    if (e) e.preventDefault();
    if (state.harness.runningTask) return;

    const prompt = dom.harnessPromptInput ? dom.harnessPromptInput.value.trim() : "";
    if (!prompt) {
      if (dom.harnessPromptInput) dom.harnessPromptInput.focus();
      return;
    }

    const worker = dom.harnessWorkerSelect ? dom.harnessWorkerSelect.value.trim() : "";
    const profile = dom.harnessProfileSelect ? dom.harnessProfileSelect.value.trim() : "";
    const smart_route = Boolean(dom.harnessSmartRoute && dom.harnessSmartRoute.checked);
    state.harness.smartRoute = smart_route;

    state.harness.runningTask = true;
    setButtonLoading(dom.btnHarnessRun, true, "Running...");
    if (dom.harnessPromptInput) dom.harnessPromptInput.disabled = true;
    if (dom.harnessSmartRoute) dom.harnessSmartRoute.disabled = true;
    if (dom.harnessRunFeedback) dom.harnessRunFeedback.hidden = true;

    try {
      const data = await apiRequest("/api/harness/run", {
        method: "POST",
        body: { prompt, worker, profile, smart_route },
      });

      const runRecord = normalizeHarnessRun({
        id: (data && data.run_id) || `run-${Date.now()}`,
        prompt,
        status: (data && data.status) || "completed",
        winner_worker: (data && data.winner_worker) || worker || "",
        attempts_json: (data && data.attempts_json) || "[]",
        git_diff: (data && data.git_diff) || "",
        output: (data && data.output) || "",
        created_at: new Date().toISOString(),
      });

      state.harness.runs = [
        runRecord,
        ...state.harness.runs.filter((r) => r.id !== runRecord.id),
      ];
      state.harness.runsLoaded = true;
      state.harness.expandedRuns[runRecord.id] = {
        output: Boolean(runRecord.output),
        diff: Boolean(runRecord.git_diff),
      };

      if (dom.harnessRunFeedback) {
        const isOk = classifyHarnessStatus(runRecord.status) === "completed";
        dom.harnessRunFeedback.className = `install-feedback mono ${isOk ? "is-success" : "is-error"}`;
        dom.harnessRunFeedback.textContent = `${isOk ? "✓" : "✗"} Run ${runRecord.id} [${runRecord.status}]${
          runRecord.winner_worker ? ` · winner: ${runRecord.winner_worker}` : ""
        }${smart_route ? " · smart-route" : ""}`;
        dom.harnessRunFeedback.hidden = false;
      }

      showToast({
        title: `Harness run ${runRecord.status}`,
        detail: runRecord.winner_worker
          ? `Winner: ${runRecord.winner_worker} (${runRecord.id})`
          : runRecord.id,
        type: classifyHarnessStatus(runRecord.status) === "completed" ? "success" : "info",
      });

      renderHarnessView();

      // Refresh full runs history quietly while keeping the new run if backend lags
      const previousRun = runRecord;
      await loadHarnessRuns({ silent: true });
      if (!state.harness.runs.some((r) => r.id === previousRun.id)) {
        state.harness.runs.unshift(previousRun);
      }
      renderHarnessView();
    } catch (err) {
      const msg = err.rawMessage || err.message;
      if (dom.harnessRunFeedback) {
        dom.harnessRunFeedback.className = "install-feedback mono is-error";
        dom.harnessRunFeedback.textContent = `✗ ${msg}`;
        dom.harnessRunFeedback.hidden = false;
      }
      showToast({
        title: "Harness run failed",
        detail: msg,
        type: "error",
        duration: 5500,
      });
    } finally {
      state.harness.runningTask = false;
      setButtonLoading(dom.btnHarnessRun, false, "Run");
      if (dom.harnessPromptInput) dom.harnessPromptInput.disabled = false;
      if (dom.harnessSmartRoute) dom.harnessSmartRoute.disabled = false;
    }
  }

  function setRollbackArmed(armed) {
    state.harness.rollbackArmed = Boolean(armed);
    if (dom.harnessRollbackConfirmBar) {
      dom.harnessRollbackConfirmBar.hidden = !state.harness.rollbackArmed;
    }
    if (dom.btnHarnessRollback) {
      dom.btnHarnessRollback.setAttribute(
        "aria-expanded",
        state.harness.rollbackArmed ? "true" : "false"
      );
    }
  }

  async function handleHarnessRollbackConfirm() {
    if (state.harness.rollbackRunning) return;
    state.harness.rollbackRunning = true;
    setButtonLoading(dom.btnHarnessRollbackConfirm, true, "Rolling back...");
    if (dom.btnHarnessRollbackCancel) dom.btnHarnessRollbackCancel.disabled = true;

    try {
      const data = await apiRequest("/api/harness/rollback", {
        method: "POST",
        body: { confirm: true },
      });
      const message =
        (data && data.message) || "Workspace rolled back cleanly (git checkout -- .).";

      if (dom.harnessRunFeedback) {
        dom.harnessRunFeedback.className = "install-feedback mono is-success";
        dom.harnessRunFeedback.textContent = `✓ ${message}`;
        dom.harnessRunFeedback.hidden = false;
      }

      showToast({
        title: "Workspace rolled back",
        detail: message,
        type: "success",
      });
      setRollbackArmed(false);
    } catch (err) {
      const msg = err.rawMessage || err.message;
      if (dom.harnessRunFeedback) {
        dom.harnessRunFeedback.className = "install-feedback mono is-error";
        dom.harnessRunFeedback.textContent = `✗ Rollback failed: ${msg}`;
        dom.harnessRunFeedback.hidden = false;
      }
      showToast({
        title: "Rollback failed",
        detail: msg,
        type: "error",
        duration: 5500,
      });
    } finally {
      state.harness.rollbackRunning = false;
      setButtonLoading(dom.btnHarnessRollbackConfirm, false, "Confirm Rollback");
      if (dom.btnHarnessRollbackCancel) dom.btnHarnessRollbackCancel.disabled = false;
    }
  }

  async function runHarnessProbe(payload, options = {}) {
    const body = {
      router_id: String(payload.router_id || "").trim(),
      url: String(payload.url || "").trim(),
      api_key_env: String(payload.api_key_env || "").trim(),
    };

    if (options.mode === "all") {
      if (state.harness.probingAll) return false;
      state.harness.probingAll = true;
      setButtonLoading(dom.btnHarnessProbeAll, true, "Probing...");
    } else if (options.mode === "adhoc") {
      if (state.harness.probingAdhoc) return false;
      state.harness.probingAdhoc = true;
      setButtonLoading(dom.btnHarnessProbeAdhoc, true, "Probing...");
    } else if (body.router_id) {
      if (state.harness.probingRouters.has(body.router_id)) return false;
      state.harness.probingRouters.add(body.router_id);
      renderHarnessRouters();
    }

    if (dom.harnessProbeFeedback) dom.harnessProbeFeedback.hidden = true;

    try {
      const data = await apiRequest("/api/harness/probe", {
        method: "POST",
        body,
      });
      const results = Array.isArray(data && data.results) ? data.results : [];
      let totalDiscovered = 0;

      for (const res of results) {
        const key = String(res.router_id || res.endpoint_used || body.router_id || body.url || "probed");
        const models = normalizeModelList(res.models);
        const count = typeof res.model_count === "number" ? res.model_count : models.length;
        totalDiscovered += count;

        state.harness.probeResults[key] = {
          router_id: res.router_id || key,
          endpoint_used: res.endpoint_used || body.url || "",
          provider_format: res.provider_format || "",
          model_count: count,
          models,
          api_key_env: body.api_key_env || "",
        };

        const existingRouter = state.harness.routers.find((r) => r.id === key);
        if (existingRouter && models.length > 0) {
          existingRouter.models = normalizeModelList([...models, ...(existingRouter.models || [])]);
        }
      }

      if (dom.harnessProbeFeedback) {
        dom.harnessProbeFeedback.className = "install-feedback mono is-success";
        dom.harnessProbeFeedback.textContent = `✓ Probed ${results.length} endpoint${
          results.length === 1 ? "" : "s"
        } (0 tokens) · ${totalDiscovered} model${totalDiscovered === 1 ? "" : "s"} discovered`;
        dom.harnessProbeFeedback.hidden = false;
      }

      showToast({
        title: "Router probe complete",
        detail: `${totalDiscovered} model${totalDiscovered === 1 ? "" : "s"} discovered across ${
          results.length
        } router${results.length === 1 ? "" : "s"} (0 tokens).`,
        type: "success",
      });

      renderHarnessView();
      return true;
    } catch (err) {
      const msg = err.rawMessage || err.message;
      if (dom.harnessProbeFeedback) {
        dom.harnessProbeFeedback.className = "install-feedback mono is-error";
        dom.harnessProbeFeedback.textContent = `✗ Probe failed: ${msg}`;
        dom.harnessProbeFeedback.hidden = false;
      }
      showToast({
        title: "Router probe failed",
        detail: msg,
        type: "error",
        duration: 5500,
      });
      return false;
    } finally {
      if (options.mode === "all") {
        state.harness.probingAll = false;
        setButtonLoading(dom.btnHarnessProbeAll, false, "Probe All Routers (0 tokens)");
      } else if (options.mode === "adhoc") {
        state.harness.probingAdhoc = false;
        setButtonLoading(dom.btnHarnessProbeAdhoc, false, "Probe URL");
      } else if (body.router_id) {
        state.harness.probingRouters.delete(body.router_id);
      }
      renderHarnessRouters();
    }
  }

  async function handleHarnessForgeSubmit(e) {
    if (e) e.preventDefault();
    if (state.harness.forgingProfile) return;

    const name = dom.harnessForgeName ? dom.harnessForgeName.value.trim() : "";
    const area = dom.harnessForgeArea ? dom.harnessForgeArea.value.trim() : "backend";
    const description = dom.harnessForgeDescription
      ? dom.harnessForgeDescription.value.trim()
      : "";

    if (!name) {
      if (dom.harnessForgeName) dom.harnessForgeName.focus();
      return;
    }
    if (!description) {
      if (dom.harnessForgeDescription) dom.harnessForgeDescription.focus();
      return;
    }

    state.harness.forgingProfile = true;
    setButtonLoading(dom.btnHarnessForge, true, "Forging...");
    if (dom.harnessForgeFeedback) dom.harnessForgeFeedback.hidden = true;

    try {
      const data = await apiRequest("/api/harness/forge", {
        method: "POST",
        body: { name, area, description },
      });

      state.harness.forgedPreview = {
        name: (data && data.name) || name,
        path: (data && data.path) || "",
        content: (data && data.content) || "",
      };
      state.harness.publishBundle = null;

      if (dom.harnessForgeFeedback) {
        dom.harnessForgeFeedback.className = "install-feedback mono is-success";
        dom.harnessForgeFeedback.textContent = `✓ Forged profile "${state.harness.forgedPreview.name}"${
          state.harness.forgedPreview.path ? ` -> ${state.harness.forgedPreview.path}` : ""
        }`;
        dom.harnessForgeFeedback.hidden = false;
      }

      showToast({
        title: `Forged profile ${state.harness.forgedPreview.name}`,
        detail: state.harness.forgedPreview.path || "Saved to local Sweat profiles",
        type: "success",
      });

      await loadHarnessProfiles({ silent: true });
      renderHarnessView();
    } catch (err) {
      const msg = err.rawMessage || err.message;
      if (dom.harnessForgeFeedback) {
        dom.harnessForgeFeedback.className = "install-feedback mono is-error";
        dom.harnessForgeFeedback.textContent = `✗ ${msg}`;
        dom.harnessForgeFeedback.hidden = false;
      }
      showToast({
        title: "Profile forge failed",
        detail: msg,
        type: "error",
        duration: 5500,
      });
    } finally {
      state.harness.forgingProfile = false;
      setButtonLoading(dom.btnHarnessForge, false, "Forge Profile");
    }
  }

  async function handleExportProfileBundle(profileName) {
    const targetName = String(profileName || "").trim();
    if (!targetName || state.harness.exportingBundleName) return;

    state.harness.exportingBundleName = targetName;
    if (dom.harnessForgeFeedback) dom.harnessForgeFeedback.hidden = true;
    renderHarnessProfiles();

    try {
      const data = await apiRequest("/api/harness/publish-bundle", {
        method: "POST",
        body: { name: targetName },
      });

      const resolvedName = (data && data.name) || targetName;
      const entryJson =
        data && typeof data.entry_json === "string"
          ? data.entry_json
          : JSON.stringify((data && data.entry_json) || {}, null, 2);
      const markdown = (data && data.markdown) || "";
      const prInstructions = (data && data.pr_instructions) || "";

      state.harness.publishBundle = {
        name: resolvedName,
        entry_json: entryJson,
        markdown,
        pr_instructions: prInstructions,
      };

      const matchedProfile = state.harness.profiles.find((p) => p.name === resolvedName);
      const existingSame =
        state.harness.forgedPreview && state.harness.forgedPreview.name === resolvedName
          ? state.harness.forgedPreview
          : null;

      state.harness.forgedPreview = {
        name: resolvedName,
        path: (existingSame && existingSame.path) || (matchedProfile && matchedProfile.path) || "",
        content: markdown || (existingSame && existingSame.content) || "",
      };

      if (dom.harnessForgeFeedback) {
        dom.harnessForgeFeedback.className = "install-feedback mono is-success";
        dom.harnessForgeFeedback.textContent = `✓ Exported sweat-registry PR bundle for "${resolvedName}"`;
        dom.harnessForgeFeedback.hidden = false;
      }

      showToast({
        title: `PR bundle ready: ${resolvedName}`,
        detail: "Copy registry.json entry and PR instructions below.",
        type: "success",
      });

      renderHarnessProfiles();

      if (
        dom.harnessForgePreview &&
        typeof dom.harnessForgePreview.scrollIntoView === "function"
      ) {
        dom.harnessForgePreview.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    } catch (err) {
      const msg = err.rawMessage || err.message;
      if (dom.harnessForgeFeedback) {
        dom.harnessForgeFeedback.className = "install-feedback mono is-error";
        dom.harnessForgeFeedback.textContent = `✗ PR bundle export failed: ${msg}`;
        dom.harnessForgeFeedback.hidden = false;
      }
      showToast({
        title: "PR bundle export failed",
        detail: msg,
        type: "error",
        duration: 5500,
      });
    } finally {
      state.harness.exportingBundleName = "";
      renderHarnessProfiles();
    }
  }

  async function handleHarnessImageSubmit(e) {
    if (e) e.preventDefault();
    if (state.harness.generatingImage) return;

    const prompt = dom.harnessImagePrompt ? dom.harnessImagePrompt.value.trim() : "";
    if (!prompt) {
      if (dom.harnessImagePrompt) dom.harnessImagePrompt.focus();
      return;
    }

    const aspect_ratio = dom.harnessImageAspect ? dom.harnessImageAspect.value.trim() : "16:9";
    const output_path = dom.harnessImageOutput ? dom.harnessImageOutput.value.trim() : "";
    const worker = dom.harnessImageWorker ? dom.harnessImageWorker.value.trim() : "";

    state.harness.generatingImage = true;
    setButtonLoading(dom.btnHarnessGenerateImage, true, "Generating...");
    if (dom.harnessImageFeedback) dom.harnessImageFeedback.hidden = true;

    try {
      const data = await apiRequest("/api/images/generate", {
        method: "POST",
        body: { prompt, aspect_ratio, output_path, worker },
      });

      const entry = {
        prompt,
        aspect_ratio,
        provider: (data && data.provider) || "",
        model: (data && data.model) || "",
        output_path: (data && data.output_path) || "",
        relative_path: (data && data.relative_path) || (data && data.output_path) || "",
        mime_type: (data && data.mime_type) || "image/png",
        bytes: data && typeof data.bytes === "number" ? data.bytes : null,
        sha256: (data && data.sha256) || "",
      };

      state.harness.activeImage = entry;
      state.harness.imageHistory = [
        entry,
        ...state.harness.imageHistory.filter(
          (item) => item.relative_path !== entry.relative_path || item.sha256 !== entry.sha256
        ),
      ];

      if (dom.harnessImageFeedback) {
        dom.harnessImageFeedback.className = "install-feedback mono is-success";
        dom.harnessImageFeedback.textContent = `✓ Generated ${entry.relative_path || entry.output_path} (${
          entry.provider || "image"
        }${entry.bytes !== null ? ` · ${formatBytes(entry.bytes)}` : ""})`;
        dom.harnessImageFeedback.hidden = false;
      }

      showToast({
        title: "Image generated",
        detail: entry.relative_path || entry.output_path,
        type: "success",
      });

      renderHarnessView();
    } catch (err) {
      const msg = err.rawMessage || err.message;
      if (dom.harnessImageFeedback) {
        dom.harnessImageFeedback.className = "install-feedback mono is-error";
        dom.harnessImageFeedback.textContent = `✗ ${msg}`;
        dom.harnessImageFeedback.hidden = false;
      }
      showToast({
        title: "Image generation failed",
        detail: msg,
        type: "error",
        duration: 5500,
      });
    } finally {
      state.harness.generatingImage = false;
      setButtonLoading(dom.btnHarnessGenerateImage, false, "Generate Image");
    }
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
      editing: false,
      error: null,
    };

    dom.drawerKindBadge.textContent = kindLabel(normKind);
    dom.drawerTitle.textContent = id;
    dom.drawerFilename.textContent = state.drawer.filename;
    dom.btnDrawerCopy.disabled = true;
    dom.drawerModeSwitch.hidden = true;
    const editBtnInit = document.getElementById("btn-drawer-edit");
    if (editBtnInit) {
      editBtnInit.hidden = true;
      editBtnInit.textContent = "Edit";
    }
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
      const editBtn = document.getElementById("btn-drawer-edit");
      const canEdit = isMarkdown && (normKind === "skill" || normKind === "instruction");
      if (editBtn) {
        editBtn.hidden = !canEdit;
        editBtn.textContent = state.drawer.editing ? "Cancel" : "Edit";
      }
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

    if (isMarkdown && state.drawer.editing) {
      dom.drawerBody.innerHTML = `
        <div class="drawer-editor-wrap">
          <div class="drawer-edit-bar">
            <span class="mono">Editing ${escapeHtml(state.drawer.filename)} (validates agentskills.io frontmatter on save)</span>
            <div class="drawer-edit-bar-actions">
              <button type="button" class="btn btn-ghost btn-sm" id="btn-drawer-edit-cancel">Cancel</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-drawer-edit-save">Save Changes</button>
            </div>
          </div>
          <textarea id="drawer-md-editor" class="drawer-editor" spellcheck="false"></textarea>
        </div>
      `;
      const ta = document.getElementById("drawer-md-editor");
      if (ta) {
        ta.value = state.drawer.content || "";
        ta.focus();
      }
      const cBtn = document.getElementById("btn-drawer-edit-cancel");
      const sBtn = document.getElementById("btn-drawer-edit-save");
      if (cBtn) cBtn.addEventListener("click", () => setDrawerEditing(false));
      if (sBtn) sBtn.addEventListener("click", () => saveDrawerMarkdown());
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

    const topbarLabel = $("topbar-active-label");
    if (topbarLabel) {
      const titles = {
        installed: "Installed",
        explore: "Explore Registry",
        mcps: "MCP Servers",
        agents: "Detected Agents",
        sync: "Sync Targets",
        audit: "Health & Security",
        harness: "Meta-Harness",
      };
      topbarLabel.textContent = titles[viewName] || "Workspace";
    }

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
    if (viewName === "audit") {
      if (!state.auditReport && !state.auditLoading) {
        loadAudit();
      } else {
        renderAuditView();
      }
    }
    if (viewName === "explore") {
      if (!state.exploreLoaded && !state.exploreLoading) {
        loadExploreSearch(state.exploreQuery);
      } else {
        renderExploreGrid();
      }
      if (state.exploreCategories.length === 0) {
        loadExploreCategories();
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

    // Load Harness runs, routers & profiles when opening Harness view
    if (viewName === "harness") {
      if (options.subtab && dom.harnessPanels[options.subtab]) {
        switchHarnessSubtab(options.subtab);
      }
      if (!state.harness.loaded && !state.harness.loading) {
        loadHarnessData();
      } else {
        renderHarnessView();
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
    state.installedLimit = PAGE_SIZE;
    resetToggleAllConfirm();
    dom.installedFilters.querySelectorAll(".filter-pill").forEach((pill) => {
      const active = pill.dataset.kind === kind;
      pill.classList.toggle("is-active", active);
      pill.setAttribute("aria-selected", active ? "true" : "false");
    });
    renderInstalledView();
  }

  function setInstalledStatusFilter(status) {
    state.installedStatusFilter = status;
    state.installedLimit = PAGE_SIZE;
    if (dom.installedStatusFilters) {
      dom.installedStatusFilters.querySelectorAll(".filter-pill").forEach((pill) => {
        const active = pill.dataset.status === status;
        pill.classList.toggle("is-active", active);
        pill.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }
    renderInstalledView();
  }

  function setExploreFilter(kind) {
    state.exploreFilter = kind;
    state.exploreLimit = PAGE_SIZE;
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
      if (state.view === "harness" || state.harness.loaded) {
        loadHarnessData({ silent: state.view !== "harness" });
      }
    });

    // Connection retry & refresh
    dom.btnRetryConnection.addEventListener("click", () => {
      loadWorkspaceData();
      if (state.view === "agents" || state.agentsError) {
        loadDetectedAgents();
      }
      if (state.view === "harness" || state.harness.runsError || state.harness.routersError) {
        loadHarnessData();
      }
    });
    dom.btnRefreshInstalled.addEventListener("click", () => loadWorkspaceData());
    dom.btnQuickAdd.addEventListener("click", () =>
      switchView("explore", { focusInput: "github-install-input" })
    );
    dom.btnMcpsGoSync.addEventListener("click", () => switchView("sync"));

    // Update Registry buttons
    dom.btnUpdateRegistry.addEventListener("click", handleUpdateRegistry);
    if (dom.btnAppUpdate) {
      dom.btnAppUpdate.addEventListener("click", handleAppUpdate);
    }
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
      state.installedLimit = PAGE_SIZE;
      renderInstalledView();
    });

    // Overview quick-sync buttons
    if (dom.btnOverviewSyncHarness) {
      dom.btnOverviewSyncHarness.addEventListener("click", () => runSyncTarget("harness"));
    }
    if (dom.btnOverviewSyncDetected) {
      dom.btnOverviewSyncDetected.addEventListener("click", () => runSyncGlobal());
    }

    // Target / Install Modal events
    if (dom.btnTargetModalClose) {
      dom.btnTargetModalClose.addEventListener("click", closeTargetModal);
    }
    if (dom.btnTargetModalCancel) {
      dom.btnTargetModalCancel.addEventListener("click", closeTargetModal);
    }
    if (dom.targetModalBackdrop) {
      dom.targetModalBackdrop.addEventListener("click", (e) => {
        if (e.target === dom.targetModalBackdrop && !state.targetModal.busy) closeTargetModal();
      });
    }
    if (dom.btnTargetModalConfirm) {
      dom.btnTargetModalConfirm.addEventListener("click", confirmTargetModal);
    }
    if (dom.targetModalSyncNow) {
      dom.targetModalSyncNow.addEventListener("change", () => {
        state.targetModal.syncNow = Boolean(dom.targetModalSyncNow.checked);
        renderTargetModal();
      });
    }
    if (dom.btnTargetSelectDetected) {
      dom.btnTargetSelectDetected.addEventListener("click", () => {
        state.targetModal.selectedTargets = new Set(detectedTargetSet());
        state.targetModal.error = "";
        renderTargetModal();
      });
    }
    if (dom.btnTargetSelectAll) {
      dom.btnTargetSelectAll.addEventListener("click", () => {
        state.targetModal.selectedTargets = new Set(SYNC_PROVIDERS.map((p) => p.id));
        state.targetModal.error = "";
        renderTargetModal();
      });
    }
    if (dom.btnTargetSelectNone) {
      dom.btnTargetSelectNone.addEventListener("click", () => {
        state.targetModal.selectedTargets.clear();
        renderTargetModal();
      });
    }
    if (dom.targetModal) {
      dom.targetModal.addEventListener("click", (e) => {
        const scopeBtn = e.target.closest("[data-modal-scope]");
        if (scopeBtn) {
          state.targetModal.scope = scopeBtn.dataset.modalScope || "global";
          renderTargetModal();
          return;
        }
        const modeBtn = e.target.closest("[data-modal-target-mode]");
        if (modeBtn) {
          state.targetModal.targetMode = modeBtn.dataset.modalTargetMode || "all";
          state.targetModal.error = "";
          renderTargetModal();
          return;
        }
        const agentBtn = e.target.closest("[data-modal-agent]");
        if (agentBtn) {
          const id = agentBtn.dataset.modalAgent;
          if (state.targetModal.selectedTargets.has(id)) state.targetModal.selectedTargets.delete(id);
          else state.targetModal.selectedTargets.add(id);
          state.targetModal.error = "";
          renderTargetModal();
        }
      });
    }

    // Explore Direct GitHub Install
    dom.githubInstallForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const raw = dom.githubInstallInput.value.trim();
      if (!raw) {
        dom.githubInstallInput.focus();
        return;
      }
      openInstallModal(raw, { fromDirectBar: true, kind: raw.startsWith("npm:") || raw.startsWith("pypi:") || raw.startsWith("docker:") || raw.startsWith("remote:") ? "mcp" : "skill" });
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
      loadExploreSearch(state.exploreQuery);
    });

    if (dom.exploreCategories) {
      dom.exploreCategories.addEventListener("click", (e) => {
        const pill = e.target.closest(".filter-pill");
        if (!pill) return;
        setExploreCategory(pill.dataset.category || "all");
      });
    }

    dom.exploreSearch.addEventListener("input", (e) => {
      state.exploreQuery = e.target.value;
      state.exploreLimit = PAGE_SIZE;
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
      const enableAllBtn = e.target.closest("#btn-enable-all");
      if (enableAllBtn) {
        handleToggleAll(true);
        return;
      }

      const toggleAllBtn = e.target.closest("#btn-toggle-all");
      if (toggleAllBtn) {
        handleToggleAll(false);
        return;
      }

      const statusPill = e.target.closest("#installed-status-filters .filter-pill");
      if (statusPill) {
        setInstalledStatusFilter(statusPill.dataset.status || "all");
        return;
      }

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

      const editTargetsBtn = e.target.closest("[data-edit-targets-kind][data-edit-targets-id]");
      if (editTargetsBtn) {
        openEditTargetsModal(editTargetsBtn.dataset.editTargetsKind, editTargetsBtn.dataset.editTargetsId);
        return;
      }

      const removeBtn = e.target.closest("[data-remove-kind][data-remove-id]");
      if (removeBtn) {
        handleRemoveItem(removeBtn.dataset.removeKind, removeBtn.dataset.removeId);
        return;
      }

      const regInstallBtn = e.target.closest("[data-registry-install]");
      if (regInstallBtn) {
        const src = regInstallBtn.dataset.registryInstall;
        const entry = state.exploreItems.find((it) => (it.id || it.source) === src);
        openInstallModal(src, {
          fromDirectBar: false,
          kind: (entry && entry.kind) || "skill",
          id: (entry && entry.id) || src,
          name: (entry && (entry.name || entry.id)) || src,
          description: (entry && entry.description) || "",
        });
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

      const loadMoreBtn = e.target.closest("[data-load-more]");
      if (loadMoreBtn) {
        const target = loadMoreBtn.dataset.loadMore;
        if (target === "installed") {
          state.installedLimit += PAGE_SIZE;
          renderInstalledView();
        } else if (target === "explore") {
          state.exploreLimit += PAGE_SIZE;
          renderExploreGrid();
        }
        return;
      }

      const loadAllBtn = e.target.closest("[data-load-all]");
      if (loadAllBtn) {
        const target = loadAllBtn.dataset.loadAll;
        if (target === "installed") {
          state.installedLimit = Number.MAX_SAFE_INTEGER;
          renderInstalledView();
        } else if (target === "explore") {
          state.exploreLimit = Number.MAX_SAFE_INTEGER;
          renderExploreGrid();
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
          state.installedLimit = PAGE_SIZE;
          setInstalledFilter("all");
        } else if (act === "clear-explore-filters") {
          state.exploreQuery = "";
          dom.exploreSearch.value = "";
          state.exploreCategory = "all";
          state.exploreLimit = PAGE_SIZE;
          renderExploreCategoryPills();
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
        } else if (act === "refresh-harness") {
          loadHarnessData({ announceToast: true });
        } else if (act === "clear-harness-runs-filters") {
          state.harness.runsQuery = "";
          if (dom.harnessRunsSearch) dom.harnessRunsSearch.value = "";
          setHarnessRunsFilter("all");
        } else if (act === "clear-harness-models-search") {
          state.harness.modelsQuery = "";
          if (dom.harnessModelsSearch) dom.harnessModelsSearch.value = "";
          renderHarnessRouters();
        } else if (act === "clear-harness-profiles-filters") {
          state.harness.profilesQuery = "";
          if (dom.harnessProfilesSearch) dom.harnessProfilesSearch.value = "";
          setHarnessProfilesFilter("all");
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

    // Harness View controls & forms
    if (dom.btnHarnessRefresh) {
      dom.btnHarnessRefresh.addEventListener("click", () => {
        loadHarnessData({ announceToast: true });
      });
    }

    dom.harnessMetricCards.forEach((card) => {
      card.addEventListener("click", () => {
        const targetTab = card.dataset.harnessMetricTab;
        if (targetTab) switchHarnessSubtab(targetTab);
      });
    });

    if (dom.harnessSubtabs) {
      dom.harnessSubtabs.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-harness-tab]");
        if (!btn) return;
        switchHarnessSubtab(btn.dataset.harnessTab);
      });
    }

    if (dom.harnessRunForm) {
      dom.harnessRunForm.addEventListener("submit", handleHarnessRunSubmit);
    }

    if (dom.harnessSmartRoute) {
      dom.harnessSmartRoute.addEventListener("change", () => {
        const checked = Boolean(dom.harnessSmartRoute.checked);
        state.harness.smartRoute = checked;
        const pill =
          typeof dom.harnessSmartRoute.closest === "function"
            ? dom.harnessSmartRoute.closest(".smart-route-pill")
            : null;
        if (pill && pill.classList) {
          pill.classList.toggle("is-active", checked);
        }
      });
    }

    if (dom.harnessPromptInput) {
      dom.harnessPromptInput.addEventListener("keydown", (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
          e.preventDefault();
          handleHarnessRunSubmit();
        }
      });
    }

    if (dom.btnHarnessRollback) {
      dom.btnHarnessRollback.addEventListener("click", () => {
        setRollbackArmed(!state.harness.rollbackArmed);
      });
    }

    if (dom.btnHarnessRollbackCancel) {
      dom.btnHarnessRollbackCancel.addEventListener("click", () => {
        setRollbackArmed(false);
      });
    }

    if (dom.btnHarnessRollbackConfirm) {
      dom.btnHarnessRollbackConfirm.addEventListener("click", handleHarnessRollbackConfirm);
    }

    if (dom.harnessRunsFilters) {
      dom.harnessRunsFilters.addEventListener("click", (e) => {
        const pill = e.target.closest(".filter-pill");
        if (!pill) return;
        setHarnessRunsFilter(pill.dataset.runsFilter || "all");
      });
    }

    if (dom.harnessRunsSearch) {
      dom.harnessRunsSearch.addEventListener("input", (e) => {
        state.harness.runsQuery = e.target.value;
        renderHarnessRuns();
      });
    }

    if (dom.harnessRunsList) {
      dom.harnessRunsList.addEventListener("click", (e) => {
        const toggleBtn = e.target.closest("[data-toggle-run-section][data-run-id]");
        if (toggleBtn) {
          const runId = toggleBtn.dataset.runId;
          const section = toggleBtn.dataset.toggleRunSection;
          if (!state.harness.expandedRuns[runId]) {
            state.harness.expandedRuns[runId] = { output: false, diff: false };
          }
          state.harness.expandedRuns[runId][section] = !state.harness.expandedRuns[runId][section];
          renderHarnessRuns();
          return;
        }

        const copyFieldBtn = e.target.closest("[data-copy-run-field][data-run-id]");
        if (copyFieldBtn) {
          const runId = copyFieldBtn.dataset.runId;
          const field = copyFieldBtn.dataset.copyRunField;
          const runObj = state.harness.runs.find((r) => r.id === runId);
          const text = runObj ? (field === "diff" ? runObj.git_diff : runObj.output) : "";
          if (text) {
            copyToClipboard(text)
              .then(() => {
                showToast({
                  title: field === "diff" ? "Copied git diff" : "Copied worker output",
                  type: "info",
                  duration: 2000,
                });
              })
              .catch(() => {
                showToast({ title: "Copy failed", type: "error" });
              });
          }
          return;
        }

        const reuseBtn = e.target.closest("[data-reuse-prompt]");
        if (reuseBtn && dom.harnessPromptInput) {
          dom.harnessPromptInput.value = reuseBtn.dataset.reusePrompt || "";
          dom.harnessPromptInput.focus();
        }
      });
    }

    if (dom.btnHarnessProbeAll) {
      dom.btnHarnessProbeAll.addEventListener("click", () => {
        runHarnessProbe({ router_id: "", url: "", api_key_env: "" }, { mode: "all" });
      });
    }

    if (dom.harnessAdhocProbeForm) {
      dom.harnessAdhocProbeForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const url = dom.harnessProbeUrl ? dom.harnessProbeUrl.value.trim() : "";
        const api_key_env = dom.harnessProbeEnv ? dom.harnessProbeEnv.value.trim() : "";
        const router_id = dom.harnessProbeRouterId ? dom.harnessProbeRouterId.value.trim() : "";
        if (!url && !router_id) {
          if (dom.harnessProbeUrl) dom.harnessProbeUrl.focus();
          return;
        }
        runHarnessProbe({ router_id, url, api_key_env }, { mode: "adhoc" });
      });
    }

    if (dom.harnessModelsSearch) {
      dom.harnessModelsSearch.addEventListener("input", (e) => {
        state.harness.modelsQuery = e.target.value;
        renderHarnessRouters();
      });
    }

    if (dom.harnessRoutersGrid) {
      dom.harnessRoutersGrid.addEventListener("click", (e) => {
        const probeBtn = e.target.closest("[data-probe-router-id]");
        if (probeBtn) {
          const rid = probeBtn.dataset.probeRouterId;
          if (rid) runHarnessProbe({ router_id: rid, url: "", api_key_env: "" }, { mode: "single" });
          return;
        }

        const expandBtn = e.target.closest("[data-expand-router-models]");
        if (expandBtn) {
          const rid = expandBtn.dataset.expandRouterModels;
          if (state.harness.expandedRouterModels.has(rid)) {
            state.harness.expandedRouterModels.delete(rid);
          } else {
            state.harness.expandedRouterModels.add(rid);
          }
          renderHarnessRouters();
        }
      });
    }

    if (dom.harnessForgeForm) {
      dom.harnessForgeForm.addEventListener("submit", handleHarnessForgeSubmit);
    }

    if (dom.harnessForgePreviewMode) {
      dom.harnessForgePreviewMode.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-forge-mode]");
        if (!btn) return;
        state.harness.forgedPreviewMode = btn.dataset.forgeMode || "rendered";
        renderForgedProfilePreview();
      });
    }

    if (dom.btnHarnessForgeExportBundle) {
      dom.btnHarnessForgeExportBundle.addEventListener("click", () => {
        const activeName =
          (state.harness.forgedPreview && state.harness.forgedPreview.name) ||
          (state.harness.publishBundle && state.harness.publishBundle.name) ||
          "";
        if (activeName) {
          handleExportProfileBundle(activeName);
        }
      });
    }

    if (dom.btnHarnessForgeCopy) {
      dom.btnHarnessForgeCopy.addEventListener("click", async () => {
        const content =
          (state.harness.forgedPreview && state.harness.forgedPreview.content) ||
          (state.harness.publishBundle && state.harness.publishBundle.markdown) ||
          "";
        if (!content) return;
        try {
          await copyToClipboard(content);
          showToast({ title: "Copied forged profile markdown", type: "info", duration: 2000 });
        } catch (_err) {
          showToast({ title: "Copy failed", type: "error" });
        }
      });
    }

    if (dom.btnHarnessBundleCopyJson) {
      dom.btnHarnessBundleCopyJson.addEventListener("click", async () => {
        const raw = state.harness.publishBundle && state.harness.publishBundle.entry_json;
        if (!raw) return;
        try {
          await copyToClipboard(formatPrettyJsonText(raw));
          const label = dom.btnHarnessBundleCopyJson.querySelector(".btn-label");
          if (label) {
            label.textContent = "Copied JSON";
            setTimeout(() => {
              label.textContent = "Copy JSON";
            }, 1500);
          }
          showToast({ title: "Copied registry.json entry", type: "info", duration: 2200 });
        } catch (_err) {
          showToast({ title: "Copy failed", type: "error" });
        }
      });
    }

    if (dom.btnHarnessBundleCopyPr) {
      dom.btnHarnessBundleCopyPr.addEventListener("click", async () => {
        const instructions =
          state.harness.publishBundle && state.harness.publishBundle.pr_instructions;
        if (!instructions) return;
        try {
          await copyToClipboard(instructions);
          showToast({ title: "Copied PR instructions", type: "info", duration: 2200 });
        } catch (_err) {
          showToast({ title: "Copy failed", type: "error" });
        }
      });
    }

    if (dom.btnHarnessBundleClose) {
      dom.btnHarnessBundleClose.addEventListener("click", () => {
        state.harness.publishBundle = null;
        if (state.harness.forgedPreview && !state.harness.forgedPreview.content) {
          state.harness.forgedPreview = null;
        }
        renderForgedProfilePreview();
      });
    }

    if (dom.harnessProfilesFilters) {
      dom.harnessProfilesFilters.addEventListener("click", (e) => {
        const pill = e.target.closest(".filter-pill");
        if (!pill) return;
        setHarnessProfilesFilter(pill.dataset.profilesFilter || "all");
      });
    }

    if (dom.harnessProfilesSearch) {
      dom.harnessProfilesSearch.addEventListener("input", (e) => {
        state.harness.profilesQuery = e.target.value;
        renderHarnessProfiles();
      });
    }

    if (dom.harnessProfilesGrid) {
      dom.harnessProfilesGrid.addEventListener("click", async (e) => {
        const exportBtn = e.target.closest("[data-export-bundle]");
        if (exportBtn) {
          const name = exportBtn.dataset.exportBundle || "";
          if (name) handleExportProfileBundle(name);
          return;
        }

        const installAgentBtn = e.target.closest("#btn-harness-agent-install");
      if (installAgentBtn) {
        const input = document.getElementById("harness-agent-source");
        const source = (input && input.value || "").trim();
        if (!source) return;
        try {
          installAgentBtn.disabled = true;
          const res = await apiRequest("/api/harness/agents/install", { body: { source } });
          if (input) input.value = "";
          await loadHarnessProfiles();
          showToast({ title: "Custom agent installed", detail: (res && res.name) || source, type: "success" });
        } catch (err) {
          showToast({ title: "Could not install custom agent", detail: err.rawMessage || err.message, type: "error" });
        } finally {
          installAgentBtn.disabled = false;
        }
        return;
      }
      const removeAgentBtn = e.target.closest("[data-remove-agent]");
      if (removeAgentBtn) {
        const name = removeAgentBtn.dataset.removeAgent;
        try {
          await apiRequest(`/api/harness/agents?id=${encodeURIComponent(name)}`, { method: "DELETE" });
          await loadHarnessProfiles();
          showToast({ title: "Custom agent removed", detail: name, type: "success" });
        } catch (err) {
          showToast({ title: "Could not remove custom agent", detail: err.rawMessage || err.message, type: "error" });
        }
        return;
      }
      const useBtn = e.target.closest("[data-use-profile]");
        if (!useBtn) return;
        const name = useBtn.dataset.useProfile || "";
        if (dom.harnessProfileSelect && name) {
          dom.harnessProfileSelect.value = name;
        }
        switchHarnessSubtab("timeline");
        if (dom.harnessPromptInput) dom.harnessPromptInput.focus();
        showToast({
          title: `Selected profile ${name}`,
          detail: "Ready to execute in Timeline & Run.",
          type: "info",
          duration: 2200,
        });
      });
    }

    if (dom.harnessImageForm) {
      dom.harnessImageForm.addEventListener("submit", handleHarnessImageSubmit);
    }

    if (dom.btnHarnessCopyImagePath) {
      dom.btnHarnessCopyImagePath.addEventListener("click", async () => {
        const active = state.harness.activeImage;
        const pathToCopy = active && (active.relative_path || active.output_path);
        if (!pathToCopy) return;
        try {
          await copyToClipboard(pathToCopy);
          showToast({ title: "Copied image path", detail: pathToCopy, type: "info", duration: 2200 });
        } catch (_err) {
          showToast({ title: "Copy failed", type: "error" });
        }
      });
    }

    if (dom.harnessImageHistory) {
      dom.harnessImageHistory.addEventListener("click", (e) => {
        const previewBtn = e.target.closest("[data-select-image-history]");
        if (!previewBtn) return;
        const idx = Number(previewBtn.dataset.selectImageHistory);
        if (Number.isInteger(idx) && state.harness.imageHistory[idx]) {
          state.harness.activeImage = state.harness.imageHistory[idx];
          renderHarnessImageStudio();
        }
      });
    }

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

    // Keyboard shortcuts: `/` focuses search, `Esc` closes modal / drawer / sidebar
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (state.targetModal.open && !state.targetModal.busy) {
          e.preventDefault();
          closeTargetModal();
          return;
        }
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
        if (state.harness.rollbackArmed) {
          e.preventDefault();
          setRollbackArmed(false);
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
        } else if (state.view === "harness") {
          if (state.harness.subtab === "routers" && dom.harnessModelsSearch) {
            dom.harnessModelsSearch.focus();
            dom.harnessModelsSearch.select();
          } else if (state.harness.subtab === "forge" && dom.harnessProfilesSearch) {
            dom.harnessProfilesSearch.focus();
            dom.harnessProfilesSearch.select();
          } else if (state.harness.subtab === "images" && dom.harnessImagePrompt) {
            dom.harnessImagePrompt.focus();
          } else if (dom.harnessRunsSearch) {
            dom.harnessRunsSearch.focus();
            dom.harnessRunsSearch.select();
          }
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

    if (dom.btnSyncPreview) {
      dom.btnSyncPreview.addEventListener("click", () => {
        loadSyncPlan();
      });
    }
    if (dom.btnSyncPlanClose) {
      dom.btnSyncPlanClose.addEventListener("click", () => {
        state.syncPlan = null;
        if (dom.syncPlanPanel) dom.syncPlanPanel.hidden = true;
      });
    }
    if (dom.btnSyncPlanApply) {
      dom.btnSyncPlanApply.addEventListener("click", async () => {
        if (dom.syncPlanPanel) dom.syncPlanPanel.hidden = true;
        if (dom.btnSyncAll) dom.btnSyncAll.click();
      });
    }
    if (dom.btnAuditRefresh) {
      dom.btnAuditRefresh.addEventListener("click", () => {
        loadAudit({ silent: false });
      });
    }
    if (dom.btnAuditFixDrift) {
      dom.btnAuditFixDrift.addEventListener("click", async () => {
        dom.btnAuditFixDrift.disabled = true;
        try {
          if (state.status && state.status.is_global_manifest) {
            await runSyncGlobal();
          } else {
            await runSyncAllTargets();
          }
          await loadAudit({ silent: true });
        } finally {
          dom.btnAuditFixDrift.disabled = false;
        }
      });
    }
    if (dom.auditFilters) {
      dom.auditFilters.addEventListener("click", (e) => {
        const pill = e.target.closest("[data-audit-tab]");
        if (!pill) return;
        state.auditTab = pill.dataset.auditTab || "findings";
        dom.auditFilters.querySelectorAll("[data-audit-tab]").forEach((btn) => {
          const active = btn === pill;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-selected", active ? "true" : "false");
        });
        renderAuditView();
      });
    }
  }

  // ------------------------------------------------------------------------
  // Health & Security Audit + Dry-Run Sync Plan
  // ------------------------------------------------------------------------
  async function loadSyncPlan() {
    if (state.syncPlanLoading) return;
    state.syncPlanLoading = true;
    try {
      const selected = Array.from(state.syncSelected);
      const q = selected.length === 1 ? `?target=${encodeURIComponent(selected[0])}` : "";
      const plan = await apiRequest(`/api/sync/plan${q}`);
      state.syncPlan = plan;
      renderSyncPlan();
    } catch (err) {
      showToast({
        title: "Dry-run preview failed",
        detail: err.rawMessage || err.message,
        type: "error",
      });
    } finally {
      state.syncPlanLoading = false;
    }
  }

  function renderSyncPlan() {
    if (!dom.syncPlanPanel || !state.syncPlan) return;
    const p = state.syncPlan;
    dom.syncPlanPanel.hidden = false;
    if (dom.syncPlanTitle) {
      dom.syncPlanTitle.textContent = `Dry-Run Sync Plan (${p.scope || "project"} · writes_started=false)`;
    }
    if (dom.syncPlanSummary) {
      dom.syncPlanSummary.textContent = `Root: ${p.sync_dir || "."} · +${p.create_count || 0} create · ~${p.update_count || 0} update · -${p.remove_count || 0} remove`;
    }
    if (dom.syncPlanList) {
      const actions = Array.isArray(p.actions) ? p.actions : [];
      if (!actions.length) {
        dom.syncPlanList.innerHTML = `<div class="muted-xs">No file mutations needed for detected targets.</div>`;
      } else {
        dom.syncPlanList.innerHTML = actions
          .slice(0, 120)
          .map(
            (a) => `<div class="plan-action-row">
              <span class="plan-badge is-${escapeHtml(a.action)}">${escapeHtml(a.action)}</span>
              <span class="kind-badge">${escapeHtml(a.target)}</span>
              <span>${escapeHtml(a.path)}</span>
            </div>`
          )
          .join("");
      }
    }
  }

  async function loadAudit(options = {}) {
    if (state.auditLoading) return;
    state.auditLoading = true;
    try {
      const report = await apiRequest("/api/audit");
      state.auditReport = report;
      renderAuditBadge();
      renderAuditView();
    } catch (err) {
      if (!options.silent) {
        showToast({
          title: "Audit failed",
          detail: err.rawMessage || err.message,
          type: "error",
        });
      }
    } finally {
      state.auditLoading = false;
    }
  }

  function renderAuditBadge() {
    const r = state.auditReport;
    if (!dom.badgeAudit || !r) return;
    if (r.high_count > 0) {
      dom.badgeAudit.textContent = `${r.high_count}!`;
      dom.badgeAudit.classList.add("is-danger");
    } else {
      dom.badgeAudit.textContent = `${r.score}%`;
      dom.badgeAudit.classList.remove("is-danger");
    }
  }

  function renderAuditView() {
    const r = state.auditReport;
    if (!dom.auditContent) return;
    if (!r) {
      dom.auditContent.innerHTML = `<div class="empty-state"><p>Click <strong>Run Audit</strong> to scan installed skills, validate agentskills.io frontmatter, calculate boot token budget, and detect harness drift.</p></div>`;
      return;
    }
    const tb = r.token_budget || {};
    if (dom.auditMetricScore) dom.auditMetricScore.textContent = `${r.score}/100`;
    if (dom.auditMetricSecurity) dom.auditMetricSecurity.textContent = `${r.high_count}H · ${r.medium_count}M`;
    if (dom.auditMetricSpec) dom.auditMetricSpec.textContent = `${r.spec_valid_count}/${r.spec_total_count}`;
    if (dom.auditMetricTokens) dom.auditMetricTokens.textContent = `~${tb.boot_catalog_tokens || 0} tok`;
    const totalDrift = (r.drift_missing_count || 0) + (r.drift_stale_count || 0);
    if (dom.auditMetricDrift) dom.auditMetricDrift.textContent = `${totalDrift} (${r.drift_untracked_count || 0} local)`;
    if (dom.btnAuditFixDrift) dom.btnAuditFixDrift.hidden = totalDrift === 0;

    const findings = Array.isArray(r.findings) ? r.findings : [];
    const secFindings = findings.filter((f) => f.category === "security" || f.category === "mcp");
    const driftList = Array.isArray(r.drift) ? r.drift : [];
    const skills = Array.isArray(r.skills) ? r.skills : [];

    if (dom.auditCountFindings) dom.auditCountFindings.textContent = String(findings.length);
    if (dom.auditCountSecurity) dom.auditCountSecurity.textContent = String(secFindings.length);
    if (dom.auditCountDrift) dom.auditCountDrift.textContent = String(driftList.length);
    if (dom.auditCountSkills) dom.auditCountSkills.textContent = String(skills.length);

    const renderFinding = (f) => `
      <div class="audit-finding-card sev-${escapeHtml(f.severity)}">
        <div class="audit-finding-top">
          <div class="audit-finding-badges">
            <span class="sev-badge sev-${escapeHtml(f.severity)}">${escapeHtml(f.severity)}</span>
            <span class="kind-badge">${escapeHtml(f.category)}</span>
            <strong class="mono">${escapeHtml(f.item_id)}</strong>
            <span class="mono muted-xs">${escapeHtml(f.code)}</span>
          </div>
          ${f.path ? `<span class="mono audit-finding-meta">${escapeHtml(f.path)}</span>` : ""}
        </div>
        <div class="audit-finding-msg">${escapeHtml(f.message)}</div>
        ${f.suggestion ? `<div class="audit-finding-meta">Fix: ${escapeHtml(f.suggestion)}</div>` : ""}
      </div>`;

    if (state.auditTab === "findings") {
      dom.auditContent.innerHTML = findings.length
        ? findings.map(renderFinding).join("")
        : `<div class="audit-finding-card"><div class="audit-finding-badges"><span class="sev-badge sev-ok">CLEAN</span><strong>Zero security, spec, or drift issues found.</strong></div></div>`;
    } else if (state.auditTab === "security") {
      dom.auditContent.innerHTML = secFindings.length
        ? secFindings.map(renderFinding).join("")
        : `<div class="audit-finding-card"><div class="audit-finding-badges"><span class="sev-badge sev-ok">SECURE</span><strong>No OWASP prompt-injection, hidden Unicode, or plaintext MCP secret issues detected.</strong></div></div>`;
    } else if (state.auditTab === "drift") {
      dom.auditContent.innerHTML = driftList.length
        ? driftList
            .map(
              (d) => `<div class="audit-finding-card">
                <div class="audit-finding-top">
                  <div class="audit-finding-badges">
                    <span class="sev-badge ${d.status === "untracked" ? "sev-low" : "sev-medium"}">${escapeHtml(d.status)}</span>
                    <span class="kind-badge">${escapeHtml(d.target)}</span>
                    <strong class="mono">${escapeHtml(d.id)}</strong>
                  </div>
                  <span class="mono audit-finding-meta">${escapeHtml(d.path)}</span>
                </div>
                <div class="audit-finding-msg">${escapeHtml(d.detail)}</div>
              </div>`
            )
            .join("")
        : `<div class="audit-finding-card"><div class="audit-finding-badges"><span class="sev-badge sev-ok">IN SYNC</span><strong>All detected harnesses match your manifest with zero drift.</strong></div></div>`;
    } else {
      if (!skills.length) {
        dom.auditContent.innerHTML = `<div class="audit-finding-card">No skills installed yet.</div>`;
      } else {
        dom.auditContent.innerHTML = `<table class="audit-skill-table">
          <thead><tr><th>Skill</th><th>Spec</th><th>Lines</th><th>Boot Catalog</th><th>Full Body</th><th>Security</th></tr></thead>
          <tbody>${skills
            .map(
              (s) => `<tr>
                <td class="mono"><strong>${escapeHtml(s.id)}</strong> ${s.enabled ? "" : '<span class="muted-xs">(off)</span>'}</td>
                <td><span class="sev-badge ${s.valid_spec ? "sev-ok" : "sev-medium"}">${s.valid_spec ? "VALID" : "WARN"}</span></td>
                <td class="mono">${s.lines || 0}</td>
                <td class="mono">~${s.catalog_tokens || 0} tok</td>
                <td class="mono">~${s.body_tokens || 0} tok</td>
                <td>${s.security_high > 0 ? `<span class="sev-badge sev-high">${s.security_high} HIGH</span>` : s.security_medium > 0 ? `<span class="sev-badge sev-medium">${s.security_medium} MED</span>` : `<span class="sev-badge sev-ok">OK</span>`}</td>
              </tr>`
            )
            .join("")}</tbody></table>`;
      }
    }
    if (state.auditTab === "lockfile") {
      renderLockfileTab();
    } else if (state.auditTab === "doctor") {
      renderDoctorTab();
    } else if (state.auditTab === "snapshots") {
      renderSnapshotsTab();
    }
  }

  // ------------------------------------------------------------------------
  // P1: Workspace Profiles, SHA-256 Lockfile & Import All Detected
  // ------------------------------------------------------------------------
  let p1Profiles = [];
  let p1LockReport = null;

  async function loadWorkspaceProfiles() {
    try {
      const data = await apiRequest("/api/profiles");
      p1Profiles = Array.isArray(data.profiles) ? data.profiles : [];
      renderProfilesBar();
    } catch (_err) {
      // Non-fatal
    }
  }

  function renderProfilesBar() {
    const sel = document.getElementById("profile-select");
    const btnApply = document.getElementById("btn-profile-apply");
    const btnDel = document.getElementById("btn-profile-delete");
    if (!sel) return;
    const prev = sel.value;
    if (!p1Profiles.length) {
      sel.innerHTML = `<option value="">No saved profiles yet</option>`;
      if (btnApply) btnApply.disabled = true;
      if (btnDel) btnDel.disabled = true;
      return;
    }
    sel.innerHTML = p1Profiles
      .map(
        (p) =>
          `<option value="${escapeHtml(p.name)}">${escapeHtml(p.name)} (${(p.enabled_skills || []).length}s · ${(p.enabled_instructions || []).length}i · ${(p.enabled_mcps || []).length}m)</option>`
      )
      .join("");
    if (prev && p1Profiles.some((p) => p.name === prev)) sel.value = prev;
    if (btnApply) btnApply.disabled = false;
    if (btnDel) btnDel.disabled = false;
  }

  async function saveCurrentAsProfile() {
    const name = window.prompt("Profile name (e.g. backend-rust, frontend-react, minimal):");
    if (!name || !name.trim()) return;
    const desc = window.prompt("Optional short description:", "") || "";
    try {
      const prof = await apiRequest("/api/profiles/save", {
        method: "POST",
        body: { name: name.trim(), description: desc.trim() },
      });
      await loadWorkspaceProfiles();
      const sel = document.getElementById("profile-select");
      if (sel && prof && prof.name) sel.value = prof.name;
      showToast({
        title: `Profile "${prof.name}" saved`,
        detail: `${(prof.enabled_skills || []).length} skills, ${(prof.enabled_instructions || []).length} instructions, ${(prof.enabled_mcps || []).length} MCPs`,
        type: "success",
      });
    } catch (err) {
      showToast({ title: "Save profile failed", detail: err.rawMessage || err.message, type: "error" });
    }
  }

  async function applySelectedProfile() {
    const sel = document.getElementById("profile-select");
    const name = sel && sel.value;
    if (!name) return;
    try {
      const res = await apiRequest("/api/profiles/apply", { method: "POST", body: { name } });
      await loadWorkspaceData();
      loadAudit({ silent: true });
      showToast({
        title: `Switched to profile "${res.name}"`,
        detail: `${res.enabled_count} active · ${res.disabled_count} inactive${(res.missing_items || []).length ? ` · ${res.missing_items.length} not installed` : ""}`,
        type: "success",
      });
    } catch (err) {
      showToast({ title: "Apply profile failed", detail: err.rawMessage || err.message, type: "error" });
    }
  }

  async function deleteSelectedProfile() {
    const sel = document.getElementById("profile-select");
    const name = sel && sel.value;
    if (!name) return;
    if (!window.confirm(`Delete workspace profile "${name}"?`)) return;
    try {
      await apiRequest("/api/profiles/delete", { method: "POST", body: { name } });
      await loadWorkspaceProfiles();
      showToast({ title: `Deleted profile "${name}"`, type: "info" });
    } catch (err) {
      showToast({ title: "Delete profile failed", detail: err.rawMessage || err.message, type: "error" });
    }
  }

  async function loadLockVerify({ silent = false } = {}) {
    try {
      p1LockReport = await apiRequest("/api/lock/verify");
      const badge = document.getElementById("audit-count-lockfile");
      if (badge && p1LockReport) {
        if (!p1LockReport.lockfile_exists) badge.textContent = "none";
        else if (p1LockReport.verified) badge.textContent = "OK";
        else badge.textContent = `${(p1LockReport.modified_count || 0) + (p1LockReport.missing_count || 0) + (p1LockReport.unlocked_count || 0)}!`;
      }
      if (state.auditTab === "lockfile") renderLockfileTab();
    } catch (err) {
      if (!silent) showToast({ title: "Lockfile verify failed", detail: err.rawMessage || err.message, type: "error" });
    }
  }

  async function generateLockfileNow() {
    try {
      const rep = await apiRequest("/api/lock", { method: "POST", body: {} });
      await loadLockVerify({ silent: true });
      showToast({
        title: `Locked ${rep.locked_count} package(s)`,
        detail: rep.lockfile_path,
        type: "success",
      });
    } catch (err) {
      showToast({ title: "Lockfile generation failed", detail: err.rawMessage || err.message, type: "error" });
    }
  }

  function renderLockfileTab() {
    if (!dom.auditContent) return;
    const r = p1LockReport;
    if (!r) {
      dom.auditContent.innerHTML = `<div class="audit-finding-card">Loading SHA-256 lockfile status...</div>`;
      loadLockVerify({ silent: false });
      return;
    }
    const statusBadge = !r.lockfile_exists
      ? `<span class="sev-badge sev-medium">NO LOCKFILE</span>`
      : r.verified
        ? `<span class="sev-badge sev-ok">VERIFIED</span>`
        : `<span class="sev-badge sev-high">DRIFT / TAMPERED</span>`;
    const items = Array.isArray(r.items) ? r.items : [];
    const summaryHtml = `<div class="lockfile-summary-bar">
      <div class="audit-finding-badges">
        ${statusBadge}
        <span class="mono">${escapeHtml(r.lockfile_path || "sweat.lock")}</span>
        <span class="mono muted-xs">ok: ${r.ok_count || 0} · modified: ${r.modified_count || 0} · missing: ${r.missing_count || 0} · unlocked: ${r.unlocked_count || 0}</span>
      </div>
      <div class="sync-plan-actions">
        <button type="button" class="btn btn-primary btn-sm" id="btn-lock-gen-inline">Lock SHA-256</button>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-lock-verify-inline">Re-verify</button>
      </div>
    </div>`;
    const tableHtml = items.length
      ? `<table class="audit-skill-table">
          <thead><tr><th>Package</th><th>Kind</th><th>Status</th><th>SHA-256</th><th>Files</th></tr></thead>
          <tbody>${items
            .map((it) => {
              const sev = it.status === "ok" ? "sev-ok" : it.status === "unlocked" ? "sev-medium" : "sev-high";
              const hash = it.actual_sha256 || it.expected_sha256 || "—";
              return `<tr>
                <td class="mono"><strong>${escapeHtml(it.id)}</strong></td>
                <td><span class="kind-badge">${escapeHtml(it.kind)}</span></td>
                <td><span class="sev-badge ${sev}">${escapeHtml(it.status.toUpperCase())}</span></td>
                <td class="mono lock-hash" title="${escapeHtml(hash)}">${escapeHtml(hash.slice(0, 16))}${hash.length > 16 ? "…" : ""}</td>
                <td class="mono">${it.file_count || 0}</td>
              </tr>`;
            })
            .join("")}</tbody></table>`
      : `<div class="audit-finding-card">No installed packages to lock yet.</div>`;
    dom.auditContent.innerHTML = summaryHtml + tableHtml;
    const gBtn = document.getElementById("btn-lock-gen-inline");
    const vBtn = document.getElementById("btn-lock-verify-inline");
    if (gBtn) gBtn.addEventListener("click", generateLockfileNow);
    if (vBtn) vBtn.addEventListener("click", () => loadLockVerify({ silent: false }));
  }

  async function importAllDetectedAgents() {
    const btn = document.getElementById("btn-import-all-agents");
    if (btn) btn.disabled = true;
    try {
      const res = await apiRequest("/api/import", { method: "POST", body: { target: "all" } });
      await Promise.allSettled([loadWorkspaceData(), loadDetectedAgents({ silent: true }), loadAudit({ silent: true })]);
      showToast({
        title: "Imported from all detected agents",
        detail: `${res.skills_imported || 0} skill(s) and ${res.mcps_imported || 0} MCP server(s) imported into Sweat Global.`,
        type: "success",
      });
    } catch (err) {
      showToast({ title: "Bulk import failed", detail: err.rawMessage || err.message, type: "error" });
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function bindP1Controls() {
    const bSave = document.getElementById("btn-profile-save");
    const bApply = document.getElementById("btn-profile-apply");
    const bDel = document.getElementById("btn-profile-delete");
    const bLock = document.getElementById("btn-audit-lock");
    const bImpAll = document.getElementById("btn-import-all-agents");
    if (bSave) bSave.addEventListener("click", saveCurrentAsProfile);
    if (bApply) bApply.addEventListener("click", applySelectedProfile);
    if (bDel) bDel.addEventListener("click", deleteSelectedProfile);
    if (bLock) bLock.addEventListener("click", generateLockfileNow);
    if (bImpAll) bImpAll.addEventListener("click", importAllDetectedAgents);
  }

  // ------------------------------------------------------------------------
  // P2: Local Skill Scaffold, Live SKILL.md Drawer Editor & Team Bundles
  // ------------------------------------------------------------------------
  function setDrawerEditing(enabled) {
    if (!state.drawer.open) return;
    state.drawer.editing = Boolean(enabled);
    const editBtn = document.getElementById("btn-drawer-edit");
    if (editBtn) editBtn.textContent = state.drawer.editing ? "Cancel" : "Edit";
    renderDrawerContent();
  }

  async function saveDrawerMarkdown() {
    const ta = document.getElementById("drawer-md-editor");
    const saveBtn = document.getElementById("btn-drawer-edit-save");
    if (!ta || !state.drawer.open) return;
    const nextContent = ta.value;
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";
    }
    try {
      const res = await apiRequest("/api/item/save", {
        method: "POST",
        body: {
          kind: normalizeKind(state.drawer.kind),
          id: state.drawer.id,
          content: nextContent,
        },
      });
      state.drawer.content = nextContent;
      state.drawer.editing = false;
      const editBtn = document.getElementById("btn-drawer-edit");
      if (editBtn) editBtn.textContent = "Edit";
      renderDrawerContent();
      loadAudit({ silent: true });
      loadLockVerify({ silent: true });
      showToast({
        title: `Saved ${state.drawer.filename}`,
        detail: res.valid_spec
          ? `${res.bytes} bytes · valid agentskills.io frontmatter`
          : `${res.bytes} bytes · warning: check frontmatter name & description`,
        type: res.valid_spec ? "success" : "warning",
      });
    } catch (err) {
      showToast({ title: "Save failed", detail: err.rawMessage || err.message, type: "error" });
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Changes";
      }
    }
  }

  async function createLocalSkillPrompt() {
    const rawName = window.prompt("New skill name (agentskills.io slug, e.g. rust-perf-review):");
    if (!rawName || !rawName.trim()) return;
    const desc = window.prompt("Short description (used in agent progressive disclosure):", "") || "";
    try {
      const res = await apiRequest("/api/skills/create", {
        method: "POST",
        body: { name: rawName.trim(), description: desc.trim(), targets: [] },
      });
      await loadWorkspaceData();
      loadAudit({ silent: true });
      showToast({
        title: `Created skill "${res.id}"`,
        detail: res.skill_md_path,
        type: "success",
      });
      await openInspector("skill", res.id);
      setDrawerEditing(true);
    } catch (err) {
      showToast({ title: "Create skill failed", detail: err.rawMessage || err.message, type: "error" });
    }
  }

  async function exportTeamBundleNow() {
    try {
      const res = await apiRequest("/api/bundle/export");
      const jsonStr = JSON.stringify(res.bundle || res, null, 2) + "\n";
      const blob = new Blob([jsonStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "sweat-team.sweat-bundle.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast({
        title: "Exported secret-scrubbed Team Bundle",
        detail: `${res.skills_count || 0} skills · ${res.mcps_count || 0} MCPs · ${res.profiles_count || 0} profiles · ${res.inline_files_count || 0} inline files`,
        type: "success",
      });
    } catch (err) {
      showToast({ title: "Export bundle failed", detail: err.rawMessage || err.message, type: "error" });
    }
  }

  async function importTeamBundleFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await apiRequest("/api/bundle/import", {
        method: "POST",
        body: parsed,
      });
      await Promise.allSettled([loadWorkspaceData(), loadWorkspaceProfiles(), loadAudit({ silent: true })]);
      showToast({
        title: "Imported Sweat Team Bundle",
        detail: `+${res.added_skills || 0} skills, +${res.added_instructions || 0} instructions, +${res.added_mcps || 0} MCPs, ${res.restored_files || 0} files, ${res.restored_profiles || 0} profiles`,
        type: "success",
      });
    } catch (err) {
      showToast({ title: "Import bundle failed", detail: err.rawMessage || err.message, type: "error" });
    }
  }

  function bindP2Controls() {
    const bNew = document.getElementById("btn-new-skill");
    const bExp = document.getElementById("btn-bundle-export");
    const bImp = document.getElementById("btn-bundle-import");
    const fInp = document.getElementById("bundle-file-input");
    const bEdit = document.getElementById("btn-drawer-edit");
    if (bNew) bNew.addEventListener("click", createLocalSkillPrompt);
    if (bExp) bExp.addEventListener("click", exportTeamBundleNow);
    if (bImp && fInp) {
      bImp.addEventListener("click", () => {
        fInp.value = "";
        fInp.click();
      });
      fInp.addEventListener("change", () => {
        if (fInp.files && fInp.files[0]) importTeamBundleFile(fInp.files[0]);
      });
    }
    if (bEdit) {
      bEdit.addEventListener("click", () => setDrawerEditing(!state.drawer.editing));
    }
  }

  // ------------------------------------------------------------------------
  // P3: Environment Doctor & Manifest Snapshots
  // ------------------------------------------------------------------------
  let p3DoctorReport = null;
  let p3Snapshots = [];

  async function loadDoctor({ silent = false } = {}) {
    try {
      p3DoctorReport = await apiRequest("/api/doctor");
      const badge = document.getElementById("audit-count-doctor");
      if (badge && p3DoctorReport) {
        if (p3DoctorReport.fail_count > 0) badge.textContent = `${p3DoctorReport.fail_count} err`;
        else if (p3DoctorReport.warn_count > 0) badge.textContent = `${p3DoctorReport.warn_count} warn`;
        else badge.textContent = "OK";
      }
      if (state.auditTab === "doctor") renderDoctorTab();
    } catch (err) {
      if (!silent) showToast({ title: "Doctor check failed", detail: err.rawMessage || err.message, type: "error" });
    }
  }

  function renderDoctorTab() {
    if (!dom.auditContent) return;
    const rep = p3DoctorReport;
    if (!rep) {
      dom.auditContent.innerHTML = `<div class="audit-finding-card">Running environment diagnostics (MCP runtimes, \${ENV_VAR} keys, lockfile &amp; agents)...</div>`;
      loadDoctor({ silent: false });
      return;
    }
    const badge = rep.healthy
      ? `<span class="sev-badge sev-ok">HEALTHY</span>`
      : `<span class="sev-badge sev-high">ACTION NEEDED</span>`;
    const head = `<div class="lockfile-summary-bar">
      <div class="audit-finding-badges">
        ${badge}
        <span class="mono muted-xs">pass: ${rep.pass_count || 0} · warn: ${rep.warn_count || 0} · fail: ${rep.fail_count || 0}</span>
      </div>
      <div class="sync-plan-actions">
        <button type="button" class="btn btn-primary btn-sm" id="btn-doctor-rerun">Re-run Doctor</button>
      </div>
    </div>`;
    const checks = Array.isArray(rep.checks) ? rep.checks : [];
    const cards = checks
      .map((c) => {
        const sev = c.status === "pass" ? "sev-ok" : c.status === "warn" ? "sev-medium" : "sev-high";
        return `<div class="audit-finding-card">
          <div class="audit-finding-badges">
            <span class="sev-badge ${sev}">${escapeHtml(c.status.toUpperCase())}</span>
            <span class="kind-badge">${escapeHtml(c.category)}</span>
            <strong>${escapeHtml(c.title)}</strong>
          </div>
          <div class="mono muted-xs" style="margin-top:6px;">${escapeHtml(c.detail)}</div>
          ${c.hint ? `<div class="muted-xs" style="margin-top:4px;">Tip: ${escapeHtml(c.hint)}</div>` : ""}
        </div>`;
      })
      .join("");
    dom.auditContent.innerHTML = head + cards;
    const rerun = document.getElementById("btn-doctor-rerun");
    if (rerun) rerun.addEventListener("click", () => loadDoctor({ silent: false }));
  }

  async function loadManifestSnapshots({ silent = false } = {}) {
    try {
      const data = await apiRequest("/api/snapshots");
      p3Snapshots = Array.isArray(data.snapshots) ? data.snapshots : [];
      const badge = document.getElementById("audit-count-snapshots");
      if (badge) badge.textContent = String(p3Snapshots.length);
      if (state.auditTab === "snapshots") renderSnapshotsTab();
    } catch (err) {
      if (!silent) showToast({ title: "Failed to load snapshots", detail: err.rawMessage || err.message, type: "error" });
    }
  }

  async function saveManifestSnapshotNow() {
    const label = window.prompt("Snapshot label (e.g. before-refactor):", "manual");
    if (label === null) return;
    try {
      const snap = await apiRequest("/api/snapshots/save", {
        method: "POST",
        body: { label: label.trim() || "manual" },
      });
      await loadManifestSnapshots({ silent: true });
      showToast({
        title: `Saved snapshot "${snap.label}"`,
        detail: `${snap.id} (${snap.bytes} bytes)`,
        type: "success",
      });
    } catch (err) {
      showToast({ title: "Save snapshot failed", detail: err.rawMessage || err.message, type: "error" });
    }
  }

  async function restoreManifestSnapshotNow(id) {
    if (!window.confirm(`Restore manifest snapshot "${id}"? A safety backup of your current manifest will be saved first.`)) return;
    try {
      const res = await apiRequest("/api/snapshots/restore", {
        method: "POST",
        body: { id },
      });
      await Promise.allSettled([loadWorkspaceData(), loadManifestSnapshots({ silent: true }), loadAudit({ silent: true })]);
      showToast({
        title: `Restored snapshot "${res.label}"`,
        detail: res.backup_id ? `Previous state backed up as ${res.backup_id}` : res.manifest_path,
        type: "success",
      });
    } catch (err) {
      showToast({ title: "Restore failed", detail: err.rawMessage || err.message, type: "error" });
    }
  }

  function renderSnapshotsTab() {
    if (!dom.auditContent) return;
    const head = `<div class="lockfile-summary-bar">
      <div class="audit-finding-badges">
        <span class="sev-badge sev-ok">${p3Snapshots.length} SNAPSHOT(S)</span>
        <span class="mono muted-xs">Stored locally in ~/.sweat/snapshots/ (auto-pruned to latest 25)</span>
      </div>
      <div class="sync-plan-actions">
        <button type="button" class="btn btn-primary btn-sm" id="btn-snap-save-inline">+ Capture Snapshot</button>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-snap-refresh-inline">Refresh</button>
      </div>
    </div>`;
    const body = p3Snapshots.length
      ? `<table class="audit-skill-table">
          <thead><tr><th>Snapshot ID</th><th>Label</th><th>Created</th><th>Items</th><th>Action</th></tr></thead>
          <tbody>${p3Snapshots
            .map(
              (s) => `<tr>
                <td class="mono">${escapeHtml(s.id)}</td>
                <td><span class="kind-badge">${escapeHtml(s.label)}</span></td>
                <td class="mono muted-xs">${escapeHtml(s.created_at)}</td>
                <td class="mono">${s.skills_count || 0} sk · ${s.instructions_count || 0} inst · ${s.mcps_count || 0} mcp</td>
                <td><button type="button" class="btn btn-secondary btn-sm" data-restore-snap="${escapeHtml(s.id)}">Restore</button></td>
              </tr>`
            )
            .join("")}</tbody></table>`
      : `<div class="audit-finding-card">No manifest snapshots saved yet. Click <strong>+ Capture Snapshot</strong> before making big changes.</div>`;
    dom.auditContent.innerHTML = head + body;
    const bSave = document.getElementById("btn-snap-save-inline");
    const bRef = document.getElementById("btn-snap-refresh-inline");
    if (bSave) bSave.addEventListener("click", saveManifestSnapshotNow);
    if (bRef) bRef.addEventListener("click", () => loadManifestSnapshots({ silent: false }));
    dom.auditContent.querySelectorAll("[data-restore-snap]").forEach((btn) => {
      btn.addEventListener("click", () => restoreManifestSnapshotNow(btn.dataset.restoreSnap));
    });
  }

  // ------------------------------------------------------------------------
  // Bootstrap
  // ------------------------------------------------------------------------
  async function init() {
    bindEvents();
    bindP1Controls();
    bindP2Controls();
    renderSyncView();
    renderAgentsView();
    renderAgentsLog();
    renderHarnessView();

    const initialHash = window.location.hash.replace(/^#/, "");
    if (dom.views[initialHash]) {
      switchView(initialHash);
    }

    await loadWorkspaceData();

    // Silently prefetch detected agents so sidebar Agents badge & overview strip are live
    if (!state.agentsLoaded && !state.agentsLoading) {
      loadDetectedAgents({ silent: state.view !== "agents" }).then(() => {
        renderHubOverviewStrip();
      });
    }
    loadAudit({ silent: true });
    loadWorkspaceProfiles();
    loadLockVerify({ silent: true });
    loadDoctor({ silent: true });
    loadManifestSnapshots({ silent: true });

    // Silently prefetch harness runs so sidebar Harness badge is live
    if (!state.harness.loaded && !state.harness.loading && !state.harness.runsLoaded) {
      loadHarnessRuns({ silent: true }).then((ok) => {
        if (ok) renderHarnessMetricsAndTabs();
      });
    }

    // Silently prefetch registry count, items, and categories so Explore is live.
    // On fresh installs with an empty local registry cache, auto-fetch once in the background.
    prefetchExploreRegistry();
  }

  async function prefetchExploreRegistry() {
    try {
      let data = await apiRequest("/api/search?q=");
      let didAutoUpdate = false;

      if (
        data &&
        typeof data.total === "number" &&
        data.total === 0 &&
        !state.autoUpdateAttempted &&
        !state.updatingRegistry
      ) {
        state.autoUpdateAttempted = true;
        try {
          await apiRequest("/api/update", { method: "POST", body: {} });
          data = await apiRequest("/api/search?q=");
          didAutoUpdate = true;
        } catch (_updateErr) {
          // Silent background auto-update failure; user can retry manually on Explore tab
        }
      }

      if (data && typeof data.total === "number") {
        dom.badgeExplore.textContent = String(data.total);
        const hasActiveFilters =
          Boolean(state.exploreQuery.trim()) ||
          state.exploreCategory !== "all" ||
          state.exploreFilter !== "all";

        if ((!state.exploreLoaded || didAutoUpdate) && !hasActiveFilters) {
          state.exploreItems = Array.isArray(data.items) ? data.items : [];
          state.exploreTotal = data.total;
          state.exploreLoaded = true;
          renderExploreGrid();
        }
      }

      await loadExploreCategories();
    } catch (_err) {
      // Silent background check; user sees full error on Explore tab if needed
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

