# Changelog

All notable changes to **Sweat Hub** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

---

## [0.1.4] - 2026-12-27

Modern OpenCode/Antigravity obsidian UI polish, Sigstore release provenance signing, and clearer MCP install feedback.

### Added
- **OpenCode / Antigravity Obsidian Workspace UI Polish (`ui/index.html`, `ui/styles.css`, `ui/app.js`)**: Added sticky glassmorphic desktop workspace topbar with live view breadcrumb, subtle obsidian-crimson ambient depth, unified segmented telemetry metric strip, elevated specular cards with micro-lift hover transitions, floating command-style search & GitHub install inputs, and blurred glass drawer/toasts.
- **Sigstore Build Provenance Attestations (`.github/workflows/release.yml`)**: Enabled `actions/attest-build-provenance@v2` (`id-token: write`, `attestations: write`) on all CLI archives and Desktop App installers across Windows, macOS, and Linux.

### Fixed
- **Clearer MCP Install Toast (`ui/app.js`)**: Display `"MCP server added to manifest (no local files needed)"` instead of `"0 files saved"` when installing `strategy: "mcp-config"` MCP servers.

---

## [0.1.3] - 2026-12-26

Registry expansion, direct MCP installation schemes, single-query SQLite categories, `dev` branch fallback, and large-list Web UI responsiveness fixes.

### Added
- **481-Item Categorized Community Registry (`registry.json`)**: Expanded the bundled catalog to 481 categorized, keyword-indexed entries across skills, instructions, plugins, and 65 MCP servers spanning `npm:`, `pypi:`, `docker:`, and `remote:` sources.
- **Native MCP Scheme Installs in `sweat add` & `POST /api/add` (`src/core/source.blood`, `src/core/cli.blood`, `src/ui/server.blood`)**: Added direct and registry-ID installation for `npm:<pkg>` (`npx -y <pkg>`), `pypi:<pkg>` (`uvx <pkg>`), `docker:<image>` (`docker run -i --rm <image>`), and `remote:<http(s)://url>` MCP servers with strict input validation, writing clean `mcp_servers` entries directly into `sweat.yaml` (`strategy: "mcp-config"`, `file_count: 0`) without requiring network downloads.
- **`dev` Default-Branch Fallback in `sweat-fetcher` (`fetcher/src/client.rs`)**: When `git_ref` is omitted/empty and both `main` and `master` return HTTP 404 on `fetch_registry`, `fetch_file`, or `fetch_repo`, `sweat-fetcher` now automatically falls back to `dev` before returning `NOT_FOUND` (supporting repos like `anomalyco/blood` without `@dev`).

### Fixed
- **Eliminated N+1 SQLite Queries in Category Listing (`src/core/store.blood`, `src/core/cli.blood`, `src/ui/server.blood`)**: Added `CategoryCount` and `list_registry_category_counts` executing a single `SELECT category, COUNT(*) FROM registry_entries WHERE category != '' GROUP BY category ORDER BY category ASC` query instead of running per-category queries in a loop.
- **Explore UI Category Loading, Badge Counter, Filter Reset, Auto-Update & Progressive Pagination (`ui/app.js`, `ui/index.html`, `ui/styles.css`)**: Loaded Explore category pills on startup and view switch, prevented category/kind filtering from overwriting the total `#badge-explore` count, reset `exploreCategory` when clearing filters, added one-time background registry auto-fetch on empty first-launch caches, and added 60-item progressive pagination (`Show 60 more` / `Show all`) for smooth rendering of 500–1000+ items.
- **Repository Hygiene & Version Synchronization**: Ignored local `*.msi` installer artifacts in `.gitignore` and synchronized `SWEAT_VERSION`, `GATEWAY_SERVER_VERSION`, UI fallback badge, and Tauri desktop metadata to `0.1.3`.

---

## [0.1.2] - 2026-12-26

Native Windows Desktop App bug-fix release resolving backslash path handling, zero-setup first launch, and global agent sync routing.

### Fixed
- **Native Windows Backslash Path Normalization (`src/core/cli.blood`, `src/core/global.blood`, `src/adapters/common.blood`, `src-tauri/src/lib.rs`)**: Added `normalize_slashes` (`\` -> `/`, stripping `\\?\` prefixes) across CLI option parsing (`--home`, `--manifest`, `--fetcher`, `--ui-dir`), `resolve_home_dir`, `global_sync_root`, `project_dir_for_manifest`, `path_parent`, and Tauri sidecar arguments so `sweat detect`, `sweat import`, and `sweat sync` accurately discover Windows agent directories (OpenCode, Codex, Antigravity, Gemini, etc.) when invoked with native backslash paths.
- **Zero-Setup First Launch in `sweat ui` (`src/ui/server.blood`)**: `sweat ui` now auto-initializes `~/.sweat/` (`ensure_home_layout`) and creates the active manifest (`global.yaml` / `sweat.yaml`) on startup when missing, ensuring `GET /api/status` immediately reports `manifest_exists: true` and Sync, Toggle, Add, and Import work out of the box without running `sweat init`.
- **Global Desktop App Sync Target & OpenCode `.config/opencode/` Sync (`src/core/cli.blood`, `src/adapters/opencode.blood`, `src/adapters/common.blood`)**: When the active manifest is `<home>/global.yaml`, syncing now targets the user's machine home directory (`global_sync_root(home)`) instead of `.sweat/`. OpenCode global sync detects `.config/opencode/` layouts directly and safely merges JSONC files with comments/trailing commas without breaking project-mode behavior.
- **Version Synchronization**: Bumped `SWEAT_VERSION`, `GATEWAY_SERVER_VERSION`, UI fallback badge, and Tauri desktop metadata to `0.1.2`.

---

## [0.1.1] - 2026-12-26

Self-contained Desktop App installers across Windows, macOS, and Linux, plus real Windows/WSL2 agent auto-detection fixes.

### Added
- **100% Self-Contained Tauri v2 Desktop Installers** (`.msi` / `.exe` NSIS on Windows, `.dmg` on macOS arm64, `.AppImage` / `.deb` on Linux x86_64) now bundle the native `sweat(.exe)` CLI sidecar, `sweat-fetcher(.exe)`, and static `ui/` assets directly inside the application package (`src-tauri/tauri.conf.json` `bundle.resources`) — zero terminal, WSL, or separate fetcher installation required.
- **Native Windows x86_64 & macOS arm64 CLI Release Archives** (`sweat-v0.1.1-windows-x86_64.zip` and `sweat-v0.1.1-macos-arm64.tar.gz`) built directly in `.github/workflows/release.yml` with Blood v0.0.23 and smoke-tested before packaging.

### Fixed
- **Desktop Sidecar Port Isolation (`src-tauri/src/lib.rs`)**: Automatically allocates a fresh ephemeral loopback port (`127.0.0.1:0`) when `SWEAT_PORT` is unset so Sweat Hub Desktop always launches its own bundled sidecar instead of attaching to a stale terminal server on port `3333`.
- **Read-Only Install Directory Compatibility**: Desktop sidecar now runs with a writable user home working directory (`<USERPROFILE>\.sweat` on Windows, `~/.sweat` on macOS/Linux) and passes `--home`, `--manifest <home>/global.yaml`, `--fetcher`, and `--ui-dir` explicitly, preventing permission errors when installed under `C:\Program Files\Sweat Hub` or `/Applications/Sweat Hub.app`.
- **Cold-Start Healthcheck Window**: Extended sidecar startup healthcheck timeout to 10 seconds (`100 × 100ms`) so first-run SQLite initialization never races WebView navigation.
- **Windows & WSL2 Real Agent Auto-Detection**: Fixed agent discovery across `opencode.jsonc` / `.config/opencode`, `.codex/skills`, and `.gemini/antigravity` layouts, and eliminated GitHub Copilot false positives.

---

## [0.1.0] - 2026-12-26

Initial open-source release spanning **Phases 1–5** of the Sweat Hub & Sweat Harness architecture.

### Added

#### Sweat Agent Hub CLI & Rust Zero-Rate-Limit Fetcher
- Unified `sweat` CLI (`src/main.blood`) plus dedicated `sweat-hub` (`src/hub_main.blood`) and `sweat-harness` (`src/harness_main.blood`) entrypoints written in **Blood v0.0.23**.
- Declarative `sweat.yaml` manifest engine with deterministic round-trip serialization, package caching under `~/.sweat/packages/`, and local SQLite index (`~/.sweat/index.db` via `bsqlite`) for instant offline search (`sweat init`, `sweat update`, `sweat search`, `sweat add`, `sweat list`).
- Dedicated **Rust `sweat-fetcher`** helper binary (`fetcher/`) communicating over stdin/stdout JSON Protocol v1 with zero GitHub REST API rate-limit overhead:
  - Conditional `ETag` / `If-None-Match` (`304 Not Modified`) registry updates via `raw.githubusercontent.com`.
  - Single-request direct file fetching (`fetch_file`) and single-request tarball downloads (`fetch_repo`) from `codeload.github.com` with deterministic SHA-256 verification.
  - Pure-Rust TLS (`rustls` + `rustls-rustcrypto`) with zero OpenSSL dependencies and automatic WSL `/mnt/<drive>/...` path translation.

#### 12 Native AI Coding Agent Sync Adapters
- Non-destructive `sweat sync <target>` exporters projecting enabled instructions, skills, plugins, and MCP server configs across **12 targets**:
  - **CLI**: `opencode` (OpenCode), `codex` (OpenAI Codex), `claude` (Claude Code), `grok` (Grok CLI), `gemini` (Gemini CLI).
  - **IDE**: `cursor` (Cursor), `windsurf` (Windsurf), `copilot` (GitHub Copilot), `cline` (Cline).
  - **Agent**: `antigravity` (Antigravity), `hermes` (Hermes Agent), `zcode` (ZCode).
- Preserves user-authored notes outside managed markers (`<!-- sweat:start -->` / `<!-- sweat:end -->` and `# sweat:start` / `# sweat:end`).

#### Sweat Global, Auto-Detection & Import
- `sweat detect` to discover installed configurations, skills, and MCP servers across all 12 agents in both project and machine-global (`~`) roots.
- `sweat import <agent> [--no-sync]` accepting friendly agent aliases (e.g., `"Claude Code"`, `codex`, `opencode`) to import skills and MCP configs into `~/.sweat/global.yaml` and `~/.sweat/packages/`, with optional immediate global replication.
- `sweat sync --global [target]` to propagate `~/.sweat/global.yaml` across detected machine-global agent configs.

#### Agent-Friendly CLI Contract
- Global flags `--json`, `--yes` / `-y`, `--no-tty`, `--manifest <path>`, `--home <dir>`, `--fetcher <path>`, and `--global`.
- Structured JSON envelope responses (`{"ok":true,"command":...,"data":...}` and `{"ok":false,"error":{"code":...,"message":...}}`).
- Deterministic exit codes: `0` success, `1` configuration or runtime error, `2` upstream rate limit reached (HTTP 429).

#### Local Dark-Mode Web UI (`sweat ui`) & Tauri v2 Desktop App Scaffold
- Native Blood HTTP server (`sweat ui [--port 3333 --host 127.0.0.1 --no-open]`) with non-blocking cross-platform browser auto-open (`cmd.exe` / `wslview` / `xdg-open` / `open`) and local JSON REST API (`/api/*`).
- Zero-build, zero-framework matte-black & Blood Crimson dashboard (`ui/`) featuring six views:
  - **Installed** — Category filters, live search, crimson enable/disable toggles persisted to `sweat.yaml`, and a slide-over Markdown/JSON Inspector Drawer.
  - **Explore** — Direct GitHub Install bar (`github:owner/repo[@ref][/path]`), 1-click registry refresh, and instant SQLite index search.
  - **MCPs** — Stdio/remote MCP server inspection and inline toggles.
  - **Agents** — Live 12-agent detection grid, 1-click Import, Sync Global, and activity log.
  - **Sync** — 12 provider cards, category filters, batch Sync Selected / Sync All, and live file-write log.
  - **Harness** — Live Failover Timeline & Run bar (with **Smart Route** toggle and two-step guarded **Rollback Workspace**), Routers & Models zero-token probing, Instruction Forge (with **Export PR Bundle**), and **Image Studio**.
- Native **Tauri v2** desktop wrapper scaffold (`src-tauri/`) with matte-black `#0A0A0B` window, system tray (`Open Sweat Hub` / `Quit`), and managed `sweat ui` sidecar lifecycle.

#### Native MCP Gateway (`sweat serve` & `sweat mcp`)
- Multiplexed local MCP server (`sweat serve`) supporting `stdio` (default) and `--http --port 3334` (`POST /mcp`, `GET /health`), plus `--backend native|mcpfs` (with automatic fallback to `native`).
- Token-saving meta-tools (`sweat_mcp_search`, `sweat_mcp_inspect`, `sweat_mcp_call`) alongside `<server>__<tool>` upstream proxying over real stdio and HTTP/SSE JSON-RPC 2.0 clients.
- On-demand CLI discovery and execution (`sweat mcp search [query] [--refresh]`, `sweat mcp inspect <server>/<tool>`, `sweat mcp call <server>/<tool> --args '<json>'`) backed by SQLite `mcp_tools_cache`.

#### Multimodal Image Bridge (`sweat-mcp-image`)
- Native `generate_image` MCP tool injected into `sweat serve` when `mcp_gateway.enable_image_tool: true` or `--enable-image-tool` is enabled.
- Multi-provider Rust image generation (`gemini`, `openai`, `fal-ai`) plus `cli-bridge` image workers, exposed via `POST /api/images/generate`, `GET /api/images/view?path=...`, and the Web UI **Image Studio**.

#### Sweat Harness (Smart Probing, Hybrid Smart Routing, Auto-Failover, `/v1` Proxy, Swarm & Forge)
- Unified backwards-compatible `sweat.yaml` extensions (`routers`, `workers`, `swarm`, `routing`, `mcp_gateway`, `image_workers`).
- **Zero-token Smart Probing** (`sweat harness probe` / `POST /api/harness/probe`) discovering models across OpenAI-compatible and Ollama endpoints into SQLite `router_models`.
- **Hybrid Smart Routing** (`routing.smart_routing: true`, `--smart-route`, and `smart_route` in `POST /api/harness/run`) classifying mechanical tasks to local Ollama workers and complex architectural tasks to cloud workers while retaining full failover fallbacks.
- **Auto-Failover with `git diff` Handoff** (`sweat harness run` / `sweat run` / `POST /api/harness/run`) across `cli-bridge` and `api` workers, capturing partial output and `git diff` on `429`/`402`/`529`/`503` or non-zero exits, with full attempt timelines persisted in SQLite `harness_runs` and guarded workspace rollback (`POST /api/harness/rollback`).
- **Local `/v1` OpenAI ↔ Anthropic Proxy** (`sweat harness proxy` and mounted automatically in `sweat ui`) serving `GET /v1/models`, `POST /v1/chat/completions`, and `POST /v1/messages` with **Dynamic Context Injection** and **SSE streaming (`stream: true`)**.
- **Parallel `git worktree` Swarm Engine** (`sweat harness swarm`) executing multi-worker subtasks concurrently in isolated `.sweat-worktrees/<run-id>/` directories and temporary branches with per-task failover, optional `--merge` (with automatic `git merge --abort` on conflict), `--keep-worktrees`, and `--dry-run`.
- **Instruction Forge & Community Profile Bundles**: 5 built-in open-source templates (`backend`, `frontend`, `devops`, `security`, `blood-sqlite`), `sweat harness profiles`, `sweat harness forge`, `sweat harness publish` / `POST /api/harness/publish-bundle` PR bundle export for `shorastes/sweat-registry`, and `sweat harness install-profile`.

#### CI, Release Automation & Open-Source Documentation
- GitHub Actions CI workflow (`.github/workflows/ci.yml`) running Rust fetcher tests, Blood v0.0.23 `check` / `lint` / `test` / binary smoke tests, and Web UI + registry validation.
- GitHub Actions Release workflow (`.github/workflows/release.yml`) packaging Linux x86_64 CLI/fetcher tarballs, Windows x86_64 fetcher archives, `SHA256SUMS.txt`, GitHub Releases, and cross-platform Tauri v2 desktop builds.
- Open-source repository documentation: `README.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `SECURITY.md`, `LIMITATIONS.md`, and `LICENSE` (MIT).

### Security
- Local-first, zero-server architecture binding HTTP services to `127.0.0.1` by default.
- Environment-variable-only secret handling (`GITHUB_TOKEN`, `api_key_env`); inline secret fields in JSON IPC are actively rejected by `sweat-fetcher`.
- Strict path-traversal, symlink-escape, and decompression-bomb guards in tarball extraction, static asset serving, and `/api/images/view`.

[Unreleased]: https://github.com/shorastes/sweat/compare/v0.1.3...HEAD
[0.1.3]: https://github.com/shorastes/sweat/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/shorastes/sweat/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/shorastes/sweat/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/shorastes/sweat/releases/tag/v0.1.0
