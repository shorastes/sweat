<p align="center">
  <img src="ui/assets/logo.svg" alt="Sweat Hub" width="88" height="88" />
</p>

<h1 align="center">Sweat Hub</h1>

<p align="center">
  <strong>Written in Blood and Sweat</strong> — Local-First Agent Hub, Sync Engine &amp; MCP Gateway
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-DC2626?style=flat-square" alt="MIT License" /></a>
  <a href="https://github.com/shorastes/sweat/releases"><img src="https://img.shields.io/github/v/release/shorastes/sweat?style=flat-square&color=18181B" alt="Latest Release" /></a>
  <a href="https://github.com/shorastes/sweat-registry"><img src="https://img.shields.io/badge/registry-481%20verified%20items-18181B?style=flat-square" alt="Sweat Registry" /></a>
  <a href="https://github.com/shorastes/sweat-harness"><img src="https://img.shields.io/badge/companion-Sweat%20Harness-E11D48?style=flat-square" alt="Sweat Harness" /></a>
  <a href="https://github.com/shorastes/sweat/attestations"><img src="https://img.shields.io/badge/provenance-Sigstore-18181B?style=flat-square" alt="Sigstore Provenance" /></a>
</p>

<p align="center">
  <a href="#preview">Preview</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#supported-agents-14">14 Supported Agents</a> ·
  <a href="#native-mcp-gateway-sweat-serve">MCP Gateway</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#security--privacy">Security</a>
</p>

**Sweat Hub** is an open-source, local-first, zero-server **Agent Hub** that lets you manage, audit, scope, and synchronize coding-agent instructions, `SKILL.md` skills, plugins, and **Model Context Protocol (MCP)** servers across **14 AI coding agents** — including **Claude Code**, **OpenAI Codex**, **OpenCode**, **Cursor**, **Antigravity (`agy`)**, **Hermes Agent**, **Windsurf**, **GitHub Copilot**, **Gemini CLI**, **Cline**, **Grok CLI**, **ZCode**, **Qwen Code**, and **Sweat Harness** — from a single declarative `sweat.yaml` manifest.

No hosted backend. No vendor lock-in. No duplicated configs scattered across `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.claude/`, `.codex/`, `.opencode/`, `.agents/`, `.cursor/`, `.mcp.json`, and per-tool MCP files.

---

## Preview

<p align="center">
  <img src="docs/screenshots/hub-workspace.png" alt="Sweat Hub Workspace — Global Hub overview, detected agents, and per-item target scoping" width="100%" />
</p>
<p align="center">
  <em>Unified dark-mode workspace with live agent detection, per-item target scoping, and one-click sync to Sweat Harness and detected CLIs.</em>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/hub-install-modal.png" alt="Smart Install and Target Agent Picker modal" width="100%" /><br />
      <sub><strong>Smart Install &amp; Target Picker</strong> — install globally or per-project and scope any skill, instruction, or MCP to all agents or specific targets.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/hub-sync.png" alt="Sync Targets across 14 AI coding agents" width="100%" /><br />
      <sub><strong>14-Agent Sync Matrix</strong> — inspect native rules, skills, and MCP paths and sync any target in one click.</sub>
    </td>
  </tr>
</table>

---

## The Sweat Ecosystem

Sweat is a modular, zero-server open-source ecosystem of three repositories that share a unified `sweat.yaml` and `~/.sweat/` local store:

| Repository | Role | Stack & Highlights |
| :--- | :--- | :--- |
| **[Sweat Hub (`shorastes/sweat`)](https://github.com/shorastes/sweat)** *(this repo)* | **Agent Hub, Sync Engine & MCP Gateway** | Hybrid **Blood + Rust + Tauri v2** desktop app & CLI. Auto-detects, imports, scopes, and syncs `SKILL.md` skills, instructions, and MCP configs across 14 agents — including first-class **Claude Code** (`CLAUDE.md`, `.claude/skills/`, `.mcp.json`, `~/.claude.json`), **OpenAI Codex** (`AGENTS.md`, `.agents/skills/`, `.codex/config.toml`), **OpenCode** (`opencode.json`), **Qwen Code**, and **Sweat Harness**. |
| **[Sweat Harness (`shorastes/sweat-harness`)](https://github.com/shorastes/sweat-harness)** | **Standalone Meta-Harness & Multi-Agent Orchestrator** | Independent **pure-Rust + Tauri v2** 3-pane Studio (EN / PT-BR) & CLI. Orchestrates hybrid workers (`claude`, `codex`, `opencode`, `hermes`, Anthropic/OpenAI routers, local Ollama), parallel `git worktree` Swarms, Auto-Failover with `git diff` handoff, Shadow-Git rollback, AES-256-GCM Key Vault, and local `/v1` OpenAI + Anthropic proxy. |
| **[Sweat Registry (`shorastes/sweat-registry`)](https://github.com/shorastes/sweat-registry)** | **Community Open Catalog (`registry.json`)** | Zero-server, PR-curated catalog of **481 verified items** (**223 skills**, **193 instructions**, **65 MCP servers**) across **24 categories** — including official Anthropic & MCP entries — fetched via ETag-cached `raw.githubusercontent.com` with zero GitHub REST API rate limits. |

All binary releases and native desktop installers (`.exe`/`.msi`, `.dmg`, `.AppImage`/`.deb`) are built transparently in GitHub Actions and signed with **GitHub Artifact Attestations (Sigstore)**.

---

## Highlights

- **Per-Item Target Scoping (`targets`):** Keep a single manifest while choosing whether each skill, instruction, or MCP server applies to **all agents globally** or only **specific targets** (for example `targets: [claude, harness]` or `targets: [codex, opencode]`).
- **Global & Project Scopes (Spec-Verified Paths):** Syncs cleanly to both repository paths and official machine-global paths (`~/.claude/CLAUDE.md`, `~/.claude/skills/`, `~/.claude.json` for Claude Code; `~/.codex/AGENTS.md`, `~/.agents/skills/`, `~/.codex/config.toml` for Codex; `~/.config/opencode/` for OpenCode; `~/.sweat/global.yaml` for Sweat Harness without overwriting Harness workers/routers).
- **Non-Destructive Sync:** Updates Markdown instruction files strictly inside `<!-- sweat:start -->` / `<!-- sweat:end -->` markers (and `# sweat:start` / `# sweat:end` for YAML), preserving hand-written project docs and custom settings.
- **Token-Saving Native MCP Gateway (`sweat serve`):** Multiplexes all enabled stdio and HTTP/SSE MCP servers behind a single MCP endpoint with `sweat_mcp_search`, `sweat_mcp_inspect`, and `sweat_mcp_call` meta-tools — avoiding bloated tool definitions in Claude Code, Codex, and OpenCode context windows.
- **Zero-Server, Offline-First Search:** Caches `registry.json` in a local SQLite database (`~/.sweat/index.db`) with ETag conditional requests (`304 Not Modified`) and single-request tarball downloads (`codeload.github.com`) so you never hit GitHub's 60 req/h unauthenticated REST limit.
- **Native Desktop App & Local Web UI (`sweat ui`):** Zero Node.js runtime and zero frontend build step — served straight from Blood's native HTTP server or launched as a Tauri v2 desktop app with built-in SHA-256 verified self-updates.

---

## Quick Start

### Option 1 — Download Pre-Built Desktop App or CLI

Grab the latest Sigstore-attested installer or CLI binary for Windows, macOS, or Linux from **[GitHub Releases](https://github.com/shorastes/sweat/releases)**.

### Option 2 — CLI Workflow (60 Seconds)

```bash
# 1. Initialize sweat.yaml in your project and ~/.sweat/index.db locally
sweat init

# 2. Fetch the 481-item community registry (ETag-cached, offline searchable)
sweat update
sweat search claude
sweat search postgres --kind mcp

# 3. Add a package from the registry or directly from GitHub
sweat add github:anomalyco/blood@dev/skills/blood

# 4. Validate agentskills.io compliance, scan OWASP security risks, run Doctor & preview sync plan
sweat validate
sweat audit
sweat check
sweat doctor
sweat lock && sweat verify
sweat snapshot save pre-sync
sweat sync claude --dry-run

# 5. Author local skills, switch Workspace Profiles, or share secret-scrubbed Team Bundles
sweat new my-skill --description "Project workflow"
sweat profile save backend-stack
sweat bundle export team.sweat-bundle.json
sweat bundle import team.sweat-bundle.json

# 6. Sync to Claude Code, Codex, OpenCode, Qwen Code, or every detected agent globally
sweat sync claude
sweat sync codex
sweat sync --global

# 7. Open the local dark-mode Web UI (http://localhost:3333) with live SKILL.md editing
sweat ui
```

---

## Supported Agents (14)

Every modern coding agent expects its own directory structure and config schema. Sweat Hub translates your single `sweat.yaml` / `~/.sweat/global.yaml` into native files for all 14 targets:

| Target | CLI ID | Instructions (Project / Global) | Skills | MCP Servers |
| :--- | :--- | :--- | :--- | :--- |
| **Claude Code** | `claude` | `CLAUDE.md` / `~/.claude/CLAUDE.md` | `.claude/skills/<id>/SKILL.md` | `.mcp.json` / `~/.claude.json` (`mcpServers`) |
| **OpenAI Codex** | `codex` | `AGENTS.md` / `~/.codex/AGENTS.md` | `.agents/skills/<id>/SKILL.md` | `.codex/config.toml` (`[mcp_servers.<id>]`) |
| **OpenCode** | `opencode` | `AGENTS.md` / `~/.config/opencode/AGENTS.md` | `.opencode/skills/<id>/SKILL.md` | `opencode.json` (`mcp`) |
| **Sweat Harness** | `harness` | `~/.sweat/global.yaml` (non-destructive merge) | `~/.sweat/packages/<id>/<ref>/SKILL.md` | `~/.sweat/global.yaml` (`mcp_servers`) |
| **Antigravity** | `antigravity` | `.agents/rules/sweat.md` (+ `AGENTS.md`) | `.agents/skills/<id>/SKILL.md` | `.gemini/antigravity/mcp_config.json` (`mcpServers`) |
| **Hermes Agent** | `hermes` | `AGENTS.md` / `~/.hermes/AGENTS.md` | `.hermes/skills/<id>/SKILL.md` | `.hermes/config.yaml` (managed `mcp_servers:`) |
| **Cursor** | `cursor` | `.cursor/rules/sweat.mdc` (MDC frontmatter) | `.cursor/skills/<id>/SKILL.md` | `.cursor/mcp.json` (`mcpServers`) |
| **Windsurf** | `windsurf` | `.windsurf/rules/sweat.md` / `~/.codeium/windsurf/memories/global_rules.md` | `.windsurf/skills/<id>/SKILL.md` / `~/.codeium/windsurf/skills/` | `.windsurf/mcp_config.json` / `~/.codeium/windsurf/mcp_config.json` |
| **GitHub Copilot** | `copilot` | `.github/copilot-instructions.md` / `~/.copilot/copilot-instructions.md` | `.github/skills/<id>/SKILL.md` / `~/.copilot/skills/` | `.vscode/mcp.json` / `~/.copilot/mcp-config.json` |
| **Gemini CLI** | `gemini` | `GEMINI.md` / `~/.gemini/GEMINI.md` | `.gemini/skills/<id>/SKILL.md` | `.gemini/settings.json` (`mcpServers`) |
| **Cline** | `cline` | `.clinerules/sweat.md` / `~/.cline/rules/sweat.md` | `.cline/skills/<id>/SKILL.md` | `.cline/mcp.json` (`mcpServers`) |
| **Grok CLI** | `grok` | `AGENTS.md` / `~/.grok/AGENTS.md` | `.grok/skills/<id>/SKILL.md` | `.grok/config.toml` (`[mcp_servers.<id>]`) |
| **ZCode** | `zcode` | `AGENTS.md` / `~/.zcode/AGENTS.md` | `.zcode/skills/<id>/SKILL.md` | `.zcode/config.json` (`mcp.servers`) |
| **Qwen Code** | `qwen` | `QWEN.md` / `~/.qwen/QWEN.md` | `.qwen/skills/<id>/SKILL.md` | `.qwen/settings.json` (`mcpServers`) |

Disabled items (`enabled: false`) and items scoped to other targets via `targets: [...]` are cleanly skipped without deleting them from your manifest.

---

## Native MCP Gateway (`sweat serve`)

Connecting dozens of MCP servers directly to Claude Code, Codex, or OpenCode floods every prompt with thousands of schema tokens. **Sweat Hub** ships a native, local multiplexed MCP Gateway:

- **Stdio & HTTP modes:** Runs over `stdio` (default, plug directly into Claude Code's `.mcp.json` or Codex's `.codex/config.toml`) or `--http` (`POST /mcp`, `GET /health`).
- **Token-saving meta-tools:** Exposes `sweat_mcp_search`, `sweat_mcp_inspect`, and `sweat_mcp_call` backed by SQLite tool schema caching (`mcp_tools_cache`), plus direct `<server>__<tool>` proxying for upstream stdio and HTTP/SSE MCP servers.
- **Optional Multimodal Image Bridge (`--enable-image-tool`):** Injects a native `generate_image` MCP tool routing to Gemini/Imagen, OpenAI Images, fal.ai, or custom CLI bridges with strict workspace path confinement.

```bash
# Run as a stdio MCP gateway (connect from Claude Code, Codex, or OpenCode)
sweat serve --enable-image-tool

# Run as a local HTTP MCP gateway
sweat serve --http --port 3334 --host 127.0.0.1

# Search, inspect, and call upstream MCP tools directly from the CLI
sweat mcp search read_file
sweat mcp inspect filesystem/read_file --json
sweat mcp call filesystem/read_file --args '{"path":"README.md"}'
```

---

## Architecture

Sweat Hub uses a lean hybrid architecture pairing **[Blood](https://github.com/anomalyco/blood)** with a dedicated **Rust** fetcher binary:

```text
+-------------------------------------------------------------------+
|  sweat / sweat-hub / sweat-harness (Blood)                        |
|  - CLI & argument parsing        (src/main.blood, src/core/)      |
|  - sweat.yaml manifest engine    (src/core/manifest.blood)        |
|  - Local SQLite index (bsqlite)  (~/.sweat/index.db)              |
|  - Native MCP Gateway & Image    (src/mcp/gateway.blood)          |
|  - Harness Engine, /v1 Proxy     (src/harness/{engine,profiles,   |
|    (OpenAI + Anthropic) & Swarm   proxy,swarm}.blood)             |
|  - Agent sync adapters (13)      (src/adapters/{opencode,codex,   |
|                                   claude,harness,providers}.blood)|
|  - Local HTTP server & Web UI    (src/ui/, ui/, src-tauri/)       |
+-------------------------------+-----------------------------------+
                                |
                    stdin / stdout JSON (protocol v1)
                                |
+-------------------------------v-----------------------------------+
|  sweat-fetcher (Rust)                                             |
|  - Single-shot HTTPS/TLS helper  (fetcher/)                       |
|  - ETag conditional registry fetch (`raw.githubusercontent.com`)  |
|  - Single-request tarball extraction (`codeload.github.com`)      |
|  - Zero-token router probing (`probe_router`) & `chat_completion` |
|  - Multimodal image generation (`generate_image`: Gemini/OpenAI/  |
|    fal.ai) with `api_key_env` read strictly from environment      |
+-------------------------------------------------------------------+
```

### Zero-Server & Zero GitHub API Rate-Limit Strategy

Unauthenticated GitHub REST API calls cap out at 60 requests/hour. Sweat Hub avoids the REST API completely for standard package fetches:

1. **Registry updates (`fetch_registry`):** Fetches `registry.json` via `raw.githubusercontent.com` (or any HTTPS URL) with `ETag` / `If-None-Match` headers so unchanged registries return `304 Not Modified`.
2. **Known single files (`fetch_file`):** Downloads `SKILL.md` or instruction `.md` files in **1 direct request** from `raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}`.
3. **Repositories & subpaths (`fetch_repo`):** Downloads an entire repo or subpath in **1 single tarball request** from `codeload.github.com/{owner}/{repo}/tar.gz/...`, extracting only the requested subpath with strict path-traversal checks and deterministic SHA-256 verification.
4. **Optional `GITHUB_TOKEN`:** Set `GITHUB_TOKEN` in your environment for private repos or higher quotas. `sweat-fetcher` reads it directly from the OS environment — it is **never** passed over JSON IPC or written to disk.

---

## Security & Privacy

- **100% Local-First & Zero Telemetry:** No accounts, no tracking, no remote server. All state stays inside `./sweat.yaml` and `~/.sweat/`.
- **Signed Supply Chain:** Official releases are built in public GitHub Actions workflows and attested with **GitHub Artifact Attestations (Sigstore)** plus `SHA256SUMS.txt` verification on self-update.
- **No Secrets in Manifests or IPC:** `GITHUB_TOKEN` and provider API keys are resolved via environment variables (`api_key_env`), never serialized into `sweat.yaml` or JSON IPC payloads.
- **Safe Extraction & Path Confinement:** Tarball extraction rejects `..` traversal and symlinks outside the destination directory; generated images and UI file endpoints are strictly confined to the active workspace.

---

## Build from Source

### Prerequisites

- **Rust toolchain** (`cargo` / `rustc`) for building `sweat-fetcher`
- **Blood compiler** (`v0.0.23+`) and `clang` for building `sweat`

```bash
# 1. Build the Rust fetcher
cd fetcher && cargo build --release && cd ..

# 2. Build the Blood CLIs
blood build sweat.main -o ./sweat
blood build sweat.hub.main -o ./sweat-hub
blood build sweat.harness.main -o ./sweat-harness

# 3. Run the full test suites (Rust + Blood)
cd fetcher && cargo test && cd ..
blood check && blood lint && blood test
```

*(On Windows without native LLVM/MSVC SDK, build the Blood binary inside WSL2 via `wsl -d Ubuntu -- blood build sweat.main -o ./sweat`; WSL invokes `fetcher/target/release/sweat-fetcher.exe` directly. For the native Tauri v2 desktop app, see [`src-tauri/README.md`](src-tauri/README.md).)*

---

## CLI & API Reference

All CLI commands support `--manifest <path>`, `--home <dir>`, `--fetcher <path>`, `--global`, `--json`, `--yes` / `-y`, and `--no-tty`. Exit codes: `0` success, `1` config/runtime error, `2` upstream rate limit (`HTTP 429`).

<details>
<summary><strong>Full CLI Commands Reference</strong> (Hub, Detect/Import, MCP Gateway, Harness, UI)</summary>

### Hub & Registry Commands
- `sweat init` — Initialize `sweat.yaml` and `~/.sweat/` (`index.db`, `global.yaml`, `packages/`, `cache/`).
- `sweat update` — ETag-cached update of `registry.json` into `~/.sweat/index.db`.
- `sweat search [term] [--category <name>] [--kind skill|instruction|plugin|mcp]` — Instant offline SQLite search across 481+ items and 24 categories.
- `sweat categories` — List all registry categories with entry counts.
- `sweat add <source>` — Install by registry ID or direct GitHub source (`github:owner/repo[@ref][/path]`).
- `sweat list` — Show all declared items with source, ref, targets, and `enabled` status.
- `sweat detect` — Auto-detect all 14 supported coding agents across project and global roots.
- `sweat import <agent|all> [--no-sync]` — Import skills & MCP servers from an existing agent (or `all` detected agents) into `~/.sweat/global.yaml`.
- `sweat validate` / `sweat audit` / `sweat check` — Validate `agentskills.io` frontmatter, scan OWASP Agentic Skills risks, compute Boot Token Budget & detect 14-harness drift.
- `sweat lock` / `sweat verify` — Generate and verify deterministic SHA-256 content hashes in `sweat.lock` (detects tampering or missing files).
- `sweat profile list | save <name> | use <name> | delete <name>` — Snapshot and switch Workspace Profiles (`~/.sweat/workspace-profiles/`) in 1 click.
- `sweat sync <target> [--dry-run]` / `sweat sync --global [target] [--dry-run]` — Preview or export enabled, target-matched items to native project or machine-global configs.

### MCP Gateway Commands
- `sweat mcp search [query] [--refresh] [--global]` — Discover & search tools across enabled MCP servers (cached in `mcp_tools_cache`).
- `sweat mcp inspect <server>/<tool> [--refresh]` — Show full description and JSON `inputSchema`.
- `sweat mcp call <server>/<tool> [--args '<json>']` — Execute a tool over stdio or HTTP/SSE JSON-RPC 2.0.
- `sweat serve [--http --port 3334 --host 127.0.0.1] [--global] [--enable-image-tool]` — Launch the multiplexed MCP Gateway.

### Embedded Harness & Proxy Commands
- `sweat harness probe [router_id] [--url <url>] [--api-key-env <ENV>]` — Zero-token model discovery across `/v1/models`, `/models`, `/api/v1/models`, and Ollama `/api/tags`.
- `sweat run <prompt> [--worker <id>] [--profile <name>] [--smart-route] [--proxy-url <url>]` — Hybrid worker execution with Auto-Failover & `git diff` handoff.
- `sweat harness proxy [--port 3333 --host 127.0.0.1]` — Local `/v1/chat/completions` (OpenAI) and `/v1/messages` (Anthropic) SSE proxy with Dynamic Context Injection.
- `sweat harness swarm <goal> [--tasks "t1;;t2"] [--merge] [--keep-worktrees] [--dry-run]` — Parallel `git worktree` multi-worker execution with conflict-safe merge.
- `sweat harness profiles | forge | publish | install-profile | runs` — Manage Instruction Forge profiles and inspect SQLite failover timelines.

### Local Web UI
- `sweat ui [--port 3333] [--host 127.0.0.1] [--ui-dir ./ui] [--no-open]` — Serve the local dark-mode dashboard and mounted `/v1` proxy (with built-in SHA-256 verified self-update via **Update App**).

</details>

<details>
<summary><strong>Local REST API &amp; Mounted <code>/v1</code> Endpoints</strong></summary>

All `/api/*` endpoints return structured JSON envelopes (`{ "ok": true, "data": ... }` or `{ "ok": false, "error": { "code", "message" } }`):

| Endpoint | Description |
| :--- | :--- |
| `GET /api/status` | Version, manifest/home/project paths, registry URL, fetcher readiness, and active/total counts |
| `GET /api/items` | All items from `sweat.yaml` / `global.yaml` with `targets`, local install state, and MCP details |
| `GET /api/item/content?kind=<kind>&id=<id>` | Entrypoint Markdown (`SKILL.md`, instructions) or formatted MCP JSON for the inspector drawer |
| `POST /api/toggle` | Toggle an item (`{ "kind", "id", "enabled" }`) and persist immediately |
| `POST /api/item/targets` | Update per-item agent targets (`{ "kind", "id", "targets": [...] }`) |
| `POST /api/remove` | Remove an item from the manifest (`{ "kind", "id" }`) |
| `GET /api/search?q=<term>&category=<name>&kind=<type>` | Search cached SQLite `registry_entries` |
| `GET /api/categories` | List registry categories with entry counts |
| `POST /api/add` | Install a registry ID or direct GitHub source with optional `scope`, `targets`, and `sync_now` |
| `POST /api/sync` / `POST /api/sync/global` | Sync enabled items to project or machine-global agent configs |
| `GET /api/detect` / `POST /api/import` | Scan all 14 agents and import existing skills/MCPs into `~/.sweat/global.yaml` |
| `POST /api/update` | Refresh `registry.json` via ETag and update SQLite |
| `GET /api/harness/*` / `POST /api/harness/*` | Runs, routers, zero-token probing, execution, profiles, forge, publish-bundle, rollback |
| `POST /api/images/generate` / `GET /api/images/view` | Multimodal image generation and workspace-confined preview |
| `GET /v1/models` | OpenAI-compatible model catalog combining configured workers and probed models |
| `POST /v1/chat/completions` | Local OpenAI Chat Completions SSE proxy with Dynamic Context Injection & Auto-Failover |
| `POST /v1/messages` | Local Anthropic Messages API SSE proxy translated transparently into Sweat Harness |

</details>

<details>
<summary><strong>Unified <code>sweat.yaml</code> Example &amp; Project Layout</strong></summary>

See [`examples/sweat.yaml`](examples/sweat.yaml) and [`examples/registry.json`](examples/registry.json) for full samples.

```yaml
version: 1

registry:
  url: https://raw.githubusercontent.com/shorastes/sweat-registry/main/registry.json

instructions:
  - id: core-engineering
    source: github:shorastes/sweat-registry@main/instructions/core-engineering.md
    enabled: true

skills:
  - id: blood
    source: github:anomalyco/blood@dev/skills/blood
    ref: dev
    path: skills/blood
    entrypoint: SKILL.md
    targets: [claude, harness]
    enabled: true

mcp_servers:
  - id: context7
    command: npx
    args: ["-y", "@upstash/context7-mcp"]
    enabled: true

routing:
  default_chain: ["claude-sub", "codex-sub", "local-fast"]
  smart_routing: true
  failover:
    include_git_diff: true
    max_retries: 1
```

```text
Sweat/
├── package.blood             # Blood package manifest
├── examples/                 # Example sweat.yaml & registry.json
├── fetcher/                  # Rust online fetcher (`sweat-fetcher`)
├── src-tauri/                # Native Desktop App (Tauri v2 + sidecar)
├── ui/                       # Local dark-mode Web UI (HTML5 / CSS / Vanilla JS)
└── src/
    ├── main.blood            # Unified `sweat` CLI entrypoint
    ├── core/                 # CLI, manifest, SQLite store, fetcher IPC bridge
    ├── mcp/                  # Native MCP Gateway & `generate_image` bridge
    ├── harness/              # Embedded Harness engine, /v1 proxy, Swarm, Forge
    ├── ui/                   # Native Blood HTTP server & REST API
    └── adapters/             # Target exporters for all 13 coding agents
```

Local state lives in `~/.sweat/` (`index.db`, `global.yaml`, `packages/`, `profiles/`, `cache/`). Remaining platform/external constraints are documented transparently in [`LIMITATIONS.md`](LIMITATIONS.md).

</details>

---

## Contributing & License

Contributions, new agent adapters, and bug reports are welcome! To add a community skill, instruction profile, or MCP server to the default catalog, open a PR in **[shorastes/sweat-registry](https://github.com/shorastes/sweat-registry)**.

MIT License — see [LICENSE](LICENSE).
