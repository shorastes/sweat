<p align="center">
  <img src="ui/assets/logo.svg" alt="Sweat Hub" width="88" height="88" />
</p>

<h1 align="center">Sweat Hub</h1>

<p align="center">
  <strong>Written in Blood and Sweat</strong>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-DC2626?style=flat-square" alt="MIT License" /></a>
  <a href="https://github.com/shorastes/sweat/releases"><img src="https://img.shields.io/github/v/release/shorastes/sweat?style=flat-square&color=18181B" alt="Latest Release" /></a>
  <a href="https://github.com/shorastes/sweat-registry"><img src="https://img.shields.io/badge/registry-481%2B%20items-18181B?style=flat-square" alt="Sweat Registry" /></a>
  <a href="https://github.com/shorastes/sweat-harness"><img src="https://img.shields.io/badge/companion-Sweat%20Harness-E11D48?style=flat-square" alt="Sweat Harness" /></a>
  <a href="https://github.com/shorastes/sweat/attestations"><img src="https://img.shields.io/badge/provenance-Sigstore-18181B?style=flat-square" alt="Sigstore Provenance" /></a>
</p>

**Sweat Hub** is an open-source, local-first, zero-server **Agent Hub** for managing and syncing coding-agent instructions, skills, plugins, and MCP servers across **13 AI coding agents** — **OpenCode**, **OpenAI Codex**, **Claude Code**, **Antigravity**, **Hermes Agent**, **Cursor**, **Grok CLI**, **ZCode**, **Windsurf**, **GitHub Copilot**, **Gemini CLI**, **Cline**, and **Sweat Harness** — from a single declarative `sweat.yaml` manifest.

No hosted backend. No vendor lock-in. No duplicated configs scattered across `.opencode/`, `.agents/`, `.codex/`, `.claude/`, `.hermes/`, `.cursor/`, `.grok/`, `.zcode/`, `.windsurf/`, `.github/`, `.gemini/`, `.cline/`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, and per-tool MCP files.

---

## Preview

<p align="center">
  <img src="docs/screenshots/hub-workspace.png" alt="Sweat Hub Workspace — Global Hub overview, detected agents, and per-item target scoping" width="100%" />
</p>
<p align="center">
  <em>Unified workspace with live agent detection, per-item target pills, and one-click sync to Sweat Harness and detected CLIs.</em>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/hub-install-modal.png" alt="Smart Install and Target Agent Picker modal" width="100%" /><br />
      <sub><strong>Smart Install &amp; Target Picker</strong> — choose Global or Workspace scope and target all agents or specific ones.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/hub-sync.png" alt="Sync Targets across 13 AI coding agents" width="100%" /><br />
      <sub><strong>13-Agent Sync Matrix</strong> — inspect native rules, skills, and MCP paths and sync any target in one click.</sub>
    </td>
  </tr>
</table>

---

## The Sweat Ecosystem

Sweat is built as a modular, zero-server open-source ecosystem of three repositories that share a unified `sweat.yaml` and `~/.sweat/` local store:

| Repository | Role | Stack & Highlights |
| :--- | :--- | :--- |
| **[Sweat Hub (`shorastes/sweat`)](https://github.com/shorastes/sweat)** *(this repo)* | **Agent Hub, Sync Engine & MCP Gateway** | Hybrid **Blood + Rust + Tauri v2** desktop app & CLI. Auto-detects, imports, and syncs `SKILL.md` skills, instructions, and MCP configs across 13 agents (including first-class OpenAI Codex `AGENTS.md` + `.agents/skills/` + `.codex/config.toml`, and the Rust Sweat Harness `~/.sweat/global.yaml` + `packages/`). |
| **[Sweat Harness (`shorastes/sweat-harness`)](https://github.com/shorastes/sweat-harness)** | **Standalone Meta-Harness & Multi-Agent Orchestrator** | Independent **pure-Rust + Tauri v2** 3-pane desktop workspace & CLI. Orchestrates hybrid workers (existing CLI subscriptions like OpenAI Codex CLI, Claude Code, OpenCode, and Hermes alongside OpenAI/Anthropic routers and local Ollama), parallel `git worktree` Swarms, auto-failover with `git diff` handoff, shadow-git rollback, local `/v1` proxy, and `sweat-mcp-image`. |
| **[Sweat Registry (`shorastes/sweat-registry`)](https://github.com/shorastes/sweat-registry)** | **Community Open Catalog (`registry.json`)** | Zero-server, PR-curated directory of **481+ categorized** `SKILL.md` skills, instruction profiles, and MCP servers (`npm:`, `pypi:`, `docker:`, `remote:`), fetched via ETag-cached `raw.githubusercontent.com` without hitting GitHub API rate limits. |

All binary releases and native desktop installers (`.exe`/`.msi`, `.dmg`, `.AppImage`/`.deb`) are built transparently in GitHub Actions and signed with **GitHub Artifact Attestations (Sigstore)**.

---

## Why Sweat Hub?

Modern coding agents each expect their own directory layout and configuration format:

| Target | CLI ID | Instructions | Skills | MCP Servers |
| :--- | :--- | :--- | :--- | :--- |
| **OpenCode** | `opencode` | `AGENTS.md` (managed section) | `.opencode/skills/<id>/SKILL.md` | `opencode.json` (`mcp`) |
| **OpenAI Codex** | `codex` | `AGENTS.md` (managed section) | `.agents/skills/<id>/SKILL.md` | `.codex/config.toml` (`[mcp_servers.<id>]`) |
| **Claude Code** | `claude` | `CLAUDE.md` (managed section) | `.claude/skills/<id>/SKILL.md` | `.mcp.json` (`mcpServers`) |
| **Antigravity** | `antigravity` | `.agents/rules/sweat.md` (+ `AGENTS.md`) | `.agents/skills/<id>/SKILL.md` | `.gemini/antigravity/mcp_config.json` (`mcpServers`) |
| **Hermes Agent** | `hermes` | `AGENTS.md` (managed section) | `.hermes/skills/<id>/SKILL.md` | `.hermes/config.yaml` (managed `mcp_servers:`) |
| **Cursor** | `cursor` | `.cursor/rules/sweat.mdc` (MDC frontmatter) | `.cursor/skills/<id>/SKILL.md` | `.cursor/mcp.json` (`mcpServers`) |
| **Grok CLI** | `grok` | `AGENTS.md` (managed section) | `.grok/skills/<id>/SKILL.md` | `.grok/config.toml` (`[mcp_servers.<id>]`) |
| **ZCode** | `zcode` | `AGENTS.md` (managed section) | `.zcode/skills/<id>/SKILL.md` | `.zcode/config.json` (`mcp.servers`) |
| **Windsurf** | `windsurf` | `.windsurf/rules/sweat.md` (managed section) | `.windsurf/skills/<id>/SKILL.md` | `.windsurf/mcp_config.json` (`mcpServers`) |
| **GitHub Copilot** | `copilot` | `.github/copilot-instructions.md` (managed section) | `.github/skills/<id>/SKILL.md` | `.vscode/mcp.json` (`servers`) |
| **Gemini CLI** | `gemini` | `GEMINI.md` (managed section) | `.gemini/skills/<id>/SKILL.md` | `.gemini/settings.json` (`mcpServers`) |
| **Cline** | `cline` | `.clinerules/sweat.md` (managed section) | `.cline/skills/<id>/SKILL.md` | `.cline/mcp.json` (`mcpServers`) |

Sweat Hub keeps **one source of truth** (`sweat.yaml`) in your repository, caches packages locally in `~/.sweat/`, indexes registries in a local SQLite database for instant offline search, and cleanly renders only `enabled: true` items for whichever agent you target.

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
|  - Sweat Harness Engine, Proxy   (src/harness/{engine,profiles,   |
|    (/v1) & git worktree Swarm     proxy,swarm}.blood)             |
|  - Agent sync adapters (12)      (src/adapters/{opencode,codex,   |
|                                   claude,providers}.blood)        |
|  - Local HTTP server & Web UI    (src/ui/, ui/, src-tauri/)       |
+-------------------------------+-----------------------------------+
                                |
                    stdin / stdout JSON (protocol v1)
                                |
+-------------------------------v-----------------------------------+
|  sweat-fetcher (Rust)                                             |
|  - Single-shot HTTPS/TLS helper  (fetcher/)                       |
|  - ETag conditional registry fetch                                |
|  - Raw file & single-request tarball extraction                   |
|  - Zero-token router probing (`probe_router`) & `chat_completion` |
|  - Multimodal image generation (`generate_image`: Gemini/OpenAI/  |
|    fal.ai) with `api_key_env` read strictly from environment      |
+-------------------------------------------------------------------+
```

### Zero-Server & Zero GitHub API Rate-Limit Strategy

Unauthenticated GitHub REST API calls cap out at 60 requests/hour. Sweat Hub avoids the REST API completely for standard package fetches:

1. **Registry updates (`fetch_registry`)**: Fetches `registry.json` via `raw.githubusercontent.com` (or any HTTPS URL) with `ETag` / `If-None-Match` headers so unchanged registries return `304 Not Modified` with zero rewrite.
2. **Known single files (`fetch_file`)**: Downloads files such as `SKILL.md` or instruction `.md` files in **1 direct request** from `raw.githubusercontent.com/{owner}/{repo}/{ref}/{path}`.
3. **Repositories & subpaths (`fetch_repo`)**: Downloads an entire repo or subpath in **1 single tarball request** from `codeload.github.com/{owner}/{repo}/tar.gz/...`, extracting only the requested subpath with strict path-traversal protection and deterministic SHA-256 verification.
4. **Optional `GITHUB_TOKEN`**: Set `GITHUB_TOKEN` in your shell to access private repositories or increase upstream quotas. `sweat-fetcher` reads `GITHUB_TOKEN` directly from the process environment—the token is **never** passed through JSON IPC or persisted to disk.

---

## Installation & Build

### Prerequisites

- **Rust toolchain** (`cargo` / `rustc`) for building `sweat-fetcher`
- **Blood compiler** (`v0.0.23+`) and `clang` for building `sweat`

### Build from Source

1. **Build the Rust fetcher (`sweat-fetcher`)**:
   ```bash
   cd fetcher
   cargo build --release
   cd ..
   ```
   This produces `fetcher/target/release/sweat-fetcher` (or `sweat-fetcher.exe` on Windows).

2. **Build the Blood CLIs (`sweat`, plus optional dedicated `sweat-hub` and `sweat-harness`)**:
   ```bash
   blood build sweat.main -o ./sweat
   blood build sweat.hub.main -o ./sweat-hub
   blood build sweat.harness.main -o ./sweat-harness
   ```
   *(On Windows without native LLVM/MSVC SDK, run `wsl -d Ubuntu -- blood build sweat.main -o ./sweat` in WSL2 — WSL invokes `fetcher/target/release/sweat-fetcher.exe` directly.)*

   `sweat` automatically discovers `sweat-fetcher` next to the binary, in `./fetcher/target/release/`, `./fetcher/target/debug/`, or on `PATH` (or explicitly via `--fetcher <path>`).

3. **Run tests**:
   ```bash
   # Rust fetcher unit & integration tests
   cd fetcher && cargo test && cd ..

   # Blood core, MCP, Harness, UI & adapter tests
   blood check && blood lint && blood test
   ```

4. **(Optional) Build the Native Desktop App (`src-tauri/`)**:
   See [`src-tauri/README.md`](src-tauri/README.md) for Tauri v2 prerequisites (`cargo tauri dev` / `cargo tauri build`).

---

## CLI Commands (v0.1)

All commands support global flags:
- `--manifest <path>` — path to `sweat.yaml` (default: `./sweat.yaml`)
- `--home <dir>` — Sweat local data directory (default: `~/.sweat`)
- `--fetcher <path>` — explicit path to `sweat-fetcher` binary
- `--json` — emit a machine-readable JSON envelope (`{"ok":true,"command":"...","data":...}` on success, `{"ok":false,"error":{...}}` on failure)
- `--yes`, `-y` — non-interactive mode: accept defaults without prompting
- `--no-tty` — non-interactive mode: disable terminal prompts/ANSI output
- `--global` — select Sweat Global scope (used with `sync`, `mcp`, `serve`)

Every Hub command can also be invoked through the unified CLI prefix `sweat hub <command>` (for example `sweat hub sync --global`).

Exit codes: `0` success, `1` configuration/generic error, `2` upstream rate limit reached (HTTP 429).

### `sweat init`
Initialize a new `sweat.yaml` manifest in the current directory (configured with the default community registry `https://raw.githubusercontent.com/shorastes/sweat-registry/main/registry.json`) and set up `~/.sweat/` (`index.db`, `global.yaml`, `packages/`, `cache/`).

```bash
sweat init
```

### `sweat update`
Fetch the configured community registry (default: `https://raw.githubusercontent.com/shorastes/sweat-registry/main/registry.json`) into `~/.sweat/index.db` using ETag caching.

```bash
sweat update
```

### `sweat search [term] [--category <name>] [--kind <type>]`
Search skills, instructions, plugins, and MCP servers instantaneously against your local SQLite index (works completely offline). Every registry item carries a **category** and **keywords**, so searches match terms like `ownership`, `playwright`, `wcag`, `postgres` even when they are not in the name.

```bash
sweat search blood                        # anything Blood (dedicated category)
sweat search mcp                          # MCP servers
sweat search --category blood             # only the Blood category
sweat search --category blood --kind skill  # Blood skills only
sweat search playwright --kind mcp        # MCP servers matching a keyword
sweat search --category database --kind mcp
```

### `sweat categories`
List every registry category with its entry count.

```bash
sweat categories
sweat categories --json
```

### Registry categories & keywords
`registry.json` is schema v1 with a top-level `categories` catalogue (`id`, `name`, `description`, `keywords`) and `items`. Each item has `id`, `kind` (`skill` | `instruction` | `plugin` | `mcp`), `name`, `description`, `category`, `keywords`, `tags`, `source`, `repo`, `ref`, `path`, `entrypoint` and `homepage`.

Categories included: `blood` (dedicated — official Blood skill, language/guide docs, compiler, style, editors, examples, `pkg/` libraries and the community Blood ecosystem), `code-quality`, `testing`, `security`, `frontend`, `backend`, `database`, `devops`, `data-ai`, `science`, `game-dev` (Godot, Unity, Unreal, Roblox, Godot/Unity/Unreal/web engines, genres), `git`, `design`, `docs`, `languages`, `mobile`, `accessibility`, `observability`, `productivity`, `memory`, `reasoning`, `web`, `filesystem`, `utilities`. Use `--kind skill|instruction|plugin|mcp` to filter by item type (e.g. `sweat search --kind mcp` lists every MCP server).

The registry currently ships **~480 entries** across **24 categories** and **3 kinds** (skills, instructions, MCP servers) — including the official Anthropic skills, `addyosmani/agent-skills`, `obra/superpowers`, `sickn33/agentic-awesome-skills`, `github/awesome-copilot` instructions, 75+ game-dev skills (Godot/Unity/Unreal/Roblox/three.js/Phaser), K-Dense scientific skills (bioinformatics, chemistry, statistics, quantum), and official MCP servers (Notion, Stripe, Supabase, Atlassian, GitLab, Cloudflare, Neon, Resend, Clerk, Auth0, Airtable, Apify, Exa, Tavily, Brave, Firecrawl, PagerDuty, Grafana, MongoDB, Kubernetes, Terraform, Mem0, Todoist, Miro, Storybook, …). Every `github:`/`npm:`/`pypi:`/`remote:` source was verified against its upstream.

### `sweat add <source>`
Install a package by **registry ID** or **direct GitHub source** (`github:owner/repo`, `github:owner/repo@ref`, `github:owner/repo/path`, `github:owner/repo@ref/path`), download it into `~/.sweat/packages/`, index it in SQLite, and record it in `sweat.yaml`.

```bash
# Install the official Blood language skill directly from GitHub
sweat add github:anomalyco/blood@dev/skills/blood

# Install a single skill file directly
sweat add github:anomalyco/blood@dev/skills/blood/SKILL.md

# Install by ID from the local registry index
sweat add core-engineering
```

### `sweat list`
Display all instructions, skills, plugins, and MCP servers declared in `sweat.yaml` along with their source, ref, and active/inactive (`enabled`) status.

```bash
sweat list
```

### `sweat sync <target>`
Export all **enabled** (`enabled: true`) instructions, skills, plugins, and MCP server configurations into the target agent's native project files. Disabled items (`enabled: false`) are skipped without removing them from `sweat.yaml`.

Supported `<target>` values (13 providers): `opencode`, `codex`, `claude`, `antigravity`, `hermes`, `cursor`, `grok`, `zcode`, `windsurf`, `copilot`, `gemini`, `cline`, `harness`.

```bash
sweat sync opencode
sweat sync codex
sweat sync claude
sweat sync antigravity
sweat sync hermes
sweat sync cursor
sweat sync grok
sweat sync zcode
sweat sync windsurf
sweat sync copilot
sweat sync gemini
sweat sync cline
```

> **Non-destructive instructions & configs**: When updating Markdown instruction files (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursor/rules/sweat.mdc`, `.github/copilot-instructions.md`, etc.), Sweat Hub writes strictly inside `<!-- sweat:start -->` / `<!-- sweat:end -->` managed markers (and `# sweat:start` / `# sweat:end` for `.hermes/config.yaml`), preserving any hand-written repository notes outside those markers.

### `sweat detect`
Auto-detect the 13 supported agents in both the project root and the machine-global root (`~` when using the default `~/.sweat` home), reporting their skills and MCP servers.

```bash
sweat detect
sweat --json detect
```

### `sweat import <agent> [--no-sync]`
Import skills and MCP server configurations from an existing agent into `~/.sweat/global.yaml`, copy imported skills into `~/.sweat/packages/<id>`, and replicate immediately to all detected agents via Sweat Global sync (or pass `--no-sync` to skip immediate global replication). Agent names accept friendly aliases (for example `opencode`, `claude-code`, `Claude Code`, `codex`).

```bash
sweat import opencode
sweat import "Claude Code" --no-sync --json
```

### `sweat sync --global [target]`
Sync `~/.sweat/global.yaml` to every detected agent's machine-global configuration. Pass a target to sync one agent explicitly (even if it was not auto-detected).

```bash
sweat sync --global
sweat sync --global antigravity
sweat hub sync --global --json
```

### `sweat mcp search [query] [--refresh]`
Discover and search tools across all enabled `mcp_servers` (project `sweat.yaml` by default, or `~/.sweat/global.yaml` with `--global`). Discovered tool schemas are cached in SQLite (`~/.sweat/index.db` table `mcp_tools_cache`) for instant subsequent searches; pass `--refresh` to force a fresh upstream `tools/list` probe.

```bash
sweat mcp search
sweat mcp search read_file
sweat mcp search --refresh --json
sweat mcp search --global
```

### `sweat mcp inspect <server>/<tool> [--refresh]`
Display the full description and pretty-printed JSON `inputSchema` for a specific MCP tool. Also accepts a bare `<tool>` name when it uniquely matches one enabled server.

```bash
sweat mcp inspect filesystem/read_file
sweat mcp inspect read_file --json
```

### `sweat mcp call <server>/<tool> [--args '<json>']`
Invoke a tool directly on the configured upstream MCP server (via stdio with `McpServer.env` injection, or HTTP/SSE JSON-RPC 2.0 when `url` is configured) and print its output (or a structured JSON envelope with `--json`).

```bash
sweat mcp call filesystem/read_file --args '{"path":"README.md"}'
sweat mcp call read_file --args '{"path":"README.md"}' --json
```

### `sweat serve [--http --port 3334 --host 127.0.0.1] [--backend native|mcpfs] [--enable-image-tool]`
Start the local multiplexed MCP Gateway exposing all enabled `mcp_servers` through a single MCP server endpoint:

- **Default (`stdio`)**: Reads newline-delimited JSON-RPC 2.0 requests from `stdin` and writes responses to `stdout`. Implements `initialize` (`sweat-mcp-gateway`), `notifications/initialized`, `ping`, `tools/list`, and `tools/call`.
- **Token-saving meta-tools + upstream proxy**: `tools/list` exposes `sweat_mcp_search`, `sweat_mcp_inspect`, and `sweat_mcp_call` plus cached upstream tools prefixed as `<server>__<tool>`. `tools/call` dispatches both meta-tools and `<server>__<tool>` calls directly to the upstream server.
- **Multimodal Image Bridge (`sweat-mcp-image`)**: When `mcp_gateway.enable_image_tool: true` in `sweat.yaml` or `--enable-image-tool` is passed, `tools/list` automatically injects the native **`generate_image`** tool (`prompt`, optional `aspect_ratio`, `output_path`, `worker`) routing to configured `image_workers` (`api` via `sweat-fetcher` for Gemini/OpenAI/fal.ai, or `cli-bridge`) with strict workspace path confinement.
- **HTTP mode (`--http`)**: Serves `POST /mcp` (JSON-RPC 2.0 handler) and `GET /health` using Blood's native HTTP server (default `http://127.0.0.1:3334`).
- **Backend flag (`--backend native|mcpfs`)**: Defaults to `native`. Passing `--backend mcpfs` emits a non-fatal notice on `stderr` and falls back cleanly to `native`.

```bash
# Run as a stdio MCP gateway with native generate_image tool enabled
sweat serve --enable-image-tool

# Run as a local HTTP MCP gateway (POST /mcp, GET /health)
sweat serve --http --port 3334 --host 127.0.0.1

# Serve MCP servers declared in ~/.sweat/global.yaml
sweat serve --global
```

### `sweat harness` & `sweat run` (v0.4 — Full Sweat Harness)
Orchestrate hybrid workers (`api` OpenAI-compatible/Ollama endpoints and headless `cli-bridge` subscriptions) with zero-token Smart Probing, Auto-Failover with `git diff` handoff, a local OpenAI ↔ Anthropic `/v1` proxy with Dynamic Context Injection, a `git worktree` Swarm engine, multimodal image routing, and the Instruction Forge:

- **`sweat harness probe [router_id] [--url <url>] [--api-key-env <ENV>]`** — Discovers models across `/v1/models`, `/models`, `/api/v1/models`, and Ollama `/api/tags` via `sweat-fetcher` at **zero token cost**, caching results into SQLite `router_models`.
- **`sweat harness run <prompt> [--worker <id>] [--profile <name>] [--proxy-url <url>] [--smart-route]`** (shortcut: **`sweat run <prompt>`**) — Resolves the worker chain (`--worker` > `routing.default_chain` > configured `workers`), optionally reorders candidates via **Smart Hybrid Routing** (`--smart-route` or `routing.smart_routing: true`, routing mechanical tasks such as commit messages/formatting/linting/grep/renaming to local Ollama workers first and architectural/debugging/security tasks to cloud workers first while preserving all remaining workers as Auto-Failover fallbacks), runs `cli-bridge` commands (substituting `{prompt}` and optionally injecting `OPENAI_BASE_URL`/`ANTHROPIC_BASE_URL` via `--proxy-url`) or `api` workers (`chat_completion`), and triggers **Auto-Failover with Handoff** on rate-limit (`429`), payment (`402`), overload (`529`/`503`), or non-zero exit — capturing `git diff` and partial output before handing off to the next worker and persisting the full timeline in SQLite `harness_runs`.
- **`sweat harness proxy [--port 3333 --host 127.0.0.1]`** — Starts the standalone local model proxy (also automatically mounted inside `sweat ui` at `http://127.0.0.1:3333/v1`):
  - `GET /v1/models` — OpenAI-compatible model list combining configured `workers` and cached SQLite `router_models`.
  - `POST /v1/chat/completions` — OpenAI Chat Completions with **SSE streaming (`"stream": true` -> `text/event-stream` `chat.completion.chunk` + `data: [DONE]`)**, **Dynamic Context Injection** (matching prompt keywords against enabled `sweat.yaml` instructions/skills and SQLite `registry_entries`), Smart Hybrid Routing, Auto-Failover, and SQLite telemetry.
  - `POST /v1/messages` — **Anthropic Messages API** with **SSE streaming (`"stream": true` -> `message_start` / `content_block_start` / `content_block_delta` / `content_block_stop` / `message_delta` / `message_stop`)**, translated transparently into the same Dynamic Context + Auto-Failover pipeline.
- **`sweat harness swarm <goal> [--tasks "t1;;t2"] [--merge] [--keep-worktrees] [--dry-run] [--proxy-url <url>]`** — Runs **parallel** multi-worker Swarm tasks isolated in `.sweat-worktrees/<run-id>/<idx>-<worker>` on temporary `sweat-swarm/<run-id>/<idx>` branches (launching `cli-bridge` worktree processes concurrently via `std.sys.spawn_io`, with directory fallback outside git repos), failing over per subtask through `routing.default_chain`, capturing per-task `git diff`, optionally committing and merging succeeded task branches into the main repo via `--merge` (`git merge --no-edit`, automatically running `git merge --abort` and recording `"conflict"` status without corrupting the working tree if a conflict occurs), persisting to SQLite `harness_runs`, and cleaning up temporary worktrees/branches automatically unless `--keep-worktrees` is set.
- **`sweat harness profiles`** — Lists the 5 built-in open-source templates (`backend`, `frontend`, `devops`, `security`, `blood-sqlite`, inspired by OpenCode MIT best practices) plus any forged/installed profiles under `~/.sweat/profiles/`.
- **`sweat harness forge <name> [--area <area>] [--description <desc>]`** — Renders a structured Markdown profile (system prompt, editing rules, local-registry-enriched skill & MCP recommendations, handoff protocol) to `~/.sweat/profiles/<name>.md`.
- **`sweat harness publish <profile_name> [--out <dir>]`** — Validates a saved or built-in profile and generates a `shorastes/sweat-registry` PR-ready bundle (`registry-entry.json` + `<name>.md`) along with ready-to-run `gh pr create` instructions (supports `--json`).
- **`sweat harness install-profile <source_or_id>`** — Downloads and installs a community profile from `github:owner/repo[@ref][/path]` or local SQLite `registry_entries` via `sweat-fetcher` directly into `~/.sweat/profiles/<id>.md`.
- **`sweat harness runs [run_id] [--limit N]`** — Displays recent Harness runs and failover timelines (e.g. `claude-sub [rate_limited] -> codex-sub [completed]`) from SQLite.

```bash
# Probe all routers configured in sweat.yaml (or an ad-hoc Ollama/OpenAI endpoint)
sweat harness probe
sweat harness probe --url http://localhost:11434

# Execute a task with Auto-Failover, Smart Hybrid Routing, or local /v1 proxy env injection
sweat run "Refactor the SQLite query helper and run tests" --profile blood-sqlite
sweat run "Generate a commit message for staged files" --smart-route
sweat harness run "Audit auth boundaries" --worker claude-sub --proxy-url http://127.0.0.1:3333/v1 --json

# Run standalone local OpenAI + Anthropic /v1 proxy (supports stream: true SSE)
sweat harness proxy --port 3333

# Execute a parallel multi-worker Swarm with git worktree isolation & safe --merge
sweat harness swarm "Add caching layer and unit tests" --tasks "Implement cache;;Add unit tests" --merge
sweat harness swarm "Audit modules" --dry-run --json

# Inspect templates, forge/publish/install community profiles, and review recent failover timelines
sweat harness profiles
sweat harness forge rust-reviewer --area security --description "Strict Rust differential reviewer"
sweat harness publish rust-reviewer --out ./pr-bundle --json
sweat harness install-profile github:shorastes/sweat-registry@main/profiles/rust-reviewer.md
sweat harness runs --limit 10 --json
```

### `sweat ui [--port 3333]`
Launch the built-in local dark-mode web dashboard (and mounted `/v1` OpenAI + Anthropic proxy) directly from the native Blood HTTP server (`http://localhost:3333`) — zero cloud backend, zero Node.js runtime, and zero frontend build step. Automatically opens your default browser unless `--no-open`, `--no-tty`, or `--json` is set.

Options:
- `--port <port>` — HTTP port to listen on (default: `3333`)
- `--host <addr>` — IPv4 bind address (default: `127.0.0.1`)
- `--ui-dir <dir>` — static UI directory (auto-discovered from `./ui` or `<exe_dir>/ui` by default)
- `--no-open` — do not attempt to auto-open a browser window

```bash
# Start on the default address (http://127.0.0.1:3333 / http://localhost:3333)
sweat ui

# Bind to a custom port or explicit UI directory
sweat ui --port 4000 --no-open
sweat ui --host 127.0.0.1 --port 3333 --ui-dir ./ui
```

**Self-update:** the sidebar button **Update App** (or `GET /api/app/update/check` and `POST /api/app/update/apply` with `{"confirm":true}`) asks `sweat-fetcher` for the latest `shorastes/sweat` GitHub Release, verifies the archive against `SHA256SUMS.txt`, and replaces `sweat`, `sweat-hub`, `sweat-harness`, `sweat-fetcher` and `ui/` in the install directory (`SWEAT_INSTALL_DIR` overrides the directory of the running executable). Restart the Hub afterwards.

---

## Local Web UI (`sweat ui`)

Phase 3 ships an embedded developer-first dark-mode interface served straight from `sweat` via Blood's native `http` package. Static assets live in [`ui/`](ui/) (plain HTML5, CSS, and Vanilla JS) and talk to a local JSON REST API backed by the exact same `sweat.yaml`, SQLite index, `sweat-fetcher`, and sync adapters as the CLI.

### Views

- **Installed** — Compact overview of all instructions, skills, plugins, and MCP servers with category filter pills, live search, crimson enable/disable toggles (persisted immediately to `sweat.yaml`), and a slide-over **Inspector Drawer** to read `SKILL.md` / instruction Markdown or formatted MCP JSON configs.
- **Explore** — Instant search across the local SQLite registry cache alongside a **Direct GitHub Install** bar (`github:owner/repo[@ref][/path]`) and 1-click **Update Registry** refresh.
- **MCPs** — Dedicated view for configured MCP servers showing stdio commands / remote URLs, inline toggles, and quick JSON inspection.
- **Agents** — Live scan of all 13 AI coding agents detected in project and machine-global roots, displaying scope (`project`/`global`/`both`), skill/MCP counts, instruction status, detected paths, 1-click **Import**, and **Sync Global**.
- **Sync** — 1-click sync cards for all **13 AI coding agents** (**OpenCode**, **OpenAI Codex**, **Claude Code**, **Antigravity**, **Hermes Agent**, **Cursor**, **Grok CLI**, **ZCode**, **Windsurf**, **GitHub Copilot**, **Gemini CLI**, **Cline**, and **Sweat Harness**) with category filters (CLI / IDE / Agent), live search, batch **Sync All / Sync Selected**, and a monospace activity log listing every written or updated project file.
- **Harness** — Live Sweat Harness command center with 4 sub-tabs: **Timeline & Run** (prompt runner, worker/profile selectors, two-step **Rollback Workspace** via `git checkout -- .`, and horizontal Failover Timeline cards with expandable Output & syntax-highlighted `git diff`), **Routers & Models** (zero-token Smart Probing + searchable model chips + failover chain visualization), **Instruction Forge** (built-in & custom profiles + live Markdown preview), and **Image Studio** (`sweat-mcp-image` prompt/aspect-ratio generator with inline image preview and copyable path).

### Local REST API & Mounted `/v1` Model Proxy

All `/api/*` endpoints return JSON envelopes (`{ "ok": true, "data": ... }` or `{ "ok": false, "error": { "code", "message" } }`):

| Endpoint | Description |
| :--- | :--- |
| `GET /api/status` | Version, manifest/home/project paths, registry URL, fetcher readiness, and active/total counts |
| `GET /api/items` | All items from `sweat.yaml` combined with local install state and MCP server details |
| `GET /api/item/content?kind=<kind>&id=<id>` | Entrypoint Markdown (`SKILL.md`, instructions) or pretty-printed MCP JSON for the inspector drawer |
| `POST /api/toggle` | Toggle an item (`{ "kind", "id", "enabled" }`) and persist immediately to `sweat.yaml` |
| `GET /api/search?q=<term>&category=<name>&kind=<type>` | Search cached SQLite `registry_entries` by keyword/tag/category (empty `q` lists all cached entries; optional exact `category` and `kind` filters) |
| `GET /api/categories` | List registry categories with entry counts |
| `POST /api/add` | Install a registry ID or direct GitHub source (`{ "source" }`) via `sweat-fetcher` |
| `POST /api/sync` | Run the target adapter (`{ "target": "..." }`) across any of the 13 supported agents and return written files |
| `POST /api/sync/global` | Sync `~/.sweat/global.yaml` to all detected agents (`{}` or `{ "target": "<id>" }`) and return per-target sync counts and written files |
| `GET /api/detect` | Scan project and global roots for all 13 supported agents (`detected_count`, `total_targets`, `agents`) |
| `POST /api/import` | Import skills and MCP servers from a detected agent (`{ "target": "<id>" }`) into `~/.sweat/global.yaml` and replicate globally |
| `POST /api/update` | Refresh `registry.json` via ETag or local `file://` path and update SQLite `registry_entries` |
| `GET /api/harness/runs?limit=20` | List recent Sweat Harness runs, failover attempts, `git diff`, and outputs from SQLite `harness_runs` |
| `GET /api/harness/routers` | Return configured routers (with cached `router_models`), workers, `image_workers`, `default_image_worker`, `enable_image_tool`, and `default_chain` |
| `POST /api/harness/probe` | Zero-token Smart Probing (`{ "router_id", "url", "api_key_env" }`) updating SQLite `router_models` |
| `POST /api/harness/run` | Run a Harness prompt with Auto-Failover and optional Smart Hybrid Routing (`{ "prompt", "worker", "profile", "smart_route" }`) |
| `GET /api/harness/profiles` | List built-in open-source templates and user profiles under `~/.sweat/profiles/` |
| `POST /api/harness/forge` | Forge a new Instruction Forge Markdown profile (`{ "name", "area", "description" }`) |
| `POST /api/harness/publish-bundle` | Generate a copyable `shorastes/sweat-registry` PR bundle (`{ "name" }` -> `{ "name", "entry_json", "markdown", "pr_instructions" }`) |
| `POST /api/harness/rollback` | Revert unstaged workspace edits via `git checkout -- .` (requires `{ "confirm": true }` inside a Git repo) |
| `POST /api/images/generate` | Generate an image (`{ "prompt", "aspect_ratio", "output_path", "worker" }`) via `sweat-mcp-image` workers |
| `GET /api/images/view?path=<rel_path>` | Serve generated `.png`/`.jpg`/`.jpeg`/`.webp`/`.svg` image bytes strictly inside `project_dir` |
| `GET /v1/models` | OpenAI-compatible model catalog combining `manifest.workers` and SQLite `router_models` |
| `POST /v1/chat/completions` | OpenAI Chat Completions local proxy with SSE streaming (`stream: true`), Smart Hybrid Routing, Dynamic Context Injection + Auto-Failover |
| `POST /v1/messages` | Anthropic Messages API local proxy with SSE streaming (`stream: true`), translated transparently into Sweat Harness |

---

## Manifest & Registry Examples

See the complete, ready-to-use examples in [`examples/`](examples/):

- [`examples/sweat.yaml`](examples/sweat.yaml) — Full project manifest with `version: 1`, `registry`, `instructions`, `skills` (including the official Blood skill `github:anomalyco/blood@dev/skills/blood`), `plugins`, `mcp_servers`, and `enabled: true/false` toggles.
- [`examples/registry.json`](examples/registry.json) — Sample `schema_version: 1` community registry with `categories` and `keywords`, compatible with `sweat update`, `sweat search`, and `sweat categories`. The full community registry lives in [`registry.json`](registry.json).

### Unified `sweat.yaml` (Hub + Sweat Harness v0.4)

All Phase 5 sections (`routers`, `workers`, `swarm`, `routing`, `mcp_gateway`, `image_workers`) are optional and 100% backwards-compatible with existing Hub-only manifests:

```yaml
version: 1

registry:
  url: https://raw.githubusercontent.com/shorastes/sweat-registry/main/registry.json

routers:
  custom-router:
    base_url: "https://api.router-alternativo.com"
    api_key_env: "CUSTOM_ROUTER_KEY"
    auto_discover_models: true

workers:
  claude-sub:
    type: "cli-bridge"
    command: "claude"
    args: ["-p", "{prompt}", "--output-format", "json"]
  codex-sub:
    type: "cli-bridge"
    command: "codex"
    args: ["exec", "{prompt}"]
  my-api:
    type: "api"
    router: "custom-router"
    model: "deepseek/deepseek-chat"
  local-fast:
    type: "api"
    base_url: "http://localhost:11434/v1"
    model: "qwen2.5-coder:14b"

swarm:
  orchestrator: "claude-sub"
  isolation: "git-worktree"
  workers: ["codex-sub", "my-api", "local-fast"]

routing:
  default_chain:
    - "claude-sub"
    - "codex-sub"
    - "my-api"
    - "local-fast"
  smart_routing: true
  failover:
    include_git_diff: true
    max_retries: 1

mcp_gateway:
  backend: "native"
  mount_dir: "~/.sweat/mnt/mcp"
  enable_image_tool: false

image_workers:
  default: "gemini-imagen"
  gemini-imagen:
    type: "api"
    provider: "gemini"
    model: "imagen-3.0-generate-002"
    api_key_env: "GEMINI_API_KEY"
    output_dir: "./assets/images"
```

---

## Project Layout

```text
Sweat/
├── package.blood             # Blood package manifest
├── README.md                 # Documentation
├── examples/
│   ├── sweat.yaml            # Example project manifest
│   └── registry.json         # Sample community registry
├── fetcher/                  # Rust online fetcher (`sweat-fetcher`)
│   ├── Cargo.toml
│   └── src/
├── src-tauri/                # Native Desktop App wrapper (Tauri v2 + system tray + sidecar)
├── ui/                       # Local Web UI (zero build step)
│   ├── index.html            # Dark-mode dashboard shell (+ Harness Telemetry & Image Studio)
│   ├── styles.css            # Matte-black & crimson developer theme
│   ├── app.js                # Vanilla JS client for the local REST API
│   └── assets/
│       └── logo.svg          # Transparent SVG brand mark & favicon
└── src/
    ├── main.blood            # Unified `sweat` CLI entrypoint
    ├── hub_main.blood        # Dedicated `sweat-hub` entrypoint
    ├── harness_main.blood    # Dedicated `sweat-harness` entrypoint
    ├── types.blood           # Shared data types
    ├── core/                 # CLI, manifest, SQLite store, fetcher bridge
    ├── mcp/                  # Native MCP Gateway & Image Bridge (`sweat serve`, `sweat mcp ...`)
    │   ├── gateway.blood     # Stdio/HTTP MCP client, SQLite cache, gateway server & `generate_image`
    │   └── gateway_tests.blood
    ├── harness/              # Sweat Harness (`sweat harness ...`, `sweat run`)
    │   ├── engine.blood      # Smart Probing, hybrid workers, Auto-Failover & run history
    │   ├── proxy.blood       # Local /v1 OpenAI + Anthropic proxy & Dynamic Context Injection
    │   ├── swarm.blood       # Universal Swarm engine with `git worktree` isolation & cleanup
    │   ├── profiles.blood    # 5 open-source templates & Instruction Forge (`~/.sweat/profiles/`)
    │   └── harness_tests.blood
    ├── ui/                   # Native Blood HTTP server & REST API (`sweat ui`)
    │   ├── server.blood      # HTTP router, static assets, /api/* & mounted /v1/* proxy
    │   └── server_tests.blood
    └── adapters/             # Target agent exporters (13 providers)
        ├── common.blood      # Shared path, managed-section, JSON/TOML helpers
        ├── opencode.blood    # OpenCode adapter (AGENTS.md, .opencode/skills, opencode.json)
        ├── codex.blood       # OpenAI Codex adapter (AGENTS.md, .agents/skills, .codex/config.toml)
        ├── claude.blood      # Claude Code adapter (CLAUDE.md, .claude/skills, .mcp.json)
        ├── providers.blood   # Antigravity, Hermes, Cursor, Grok, ZCode, Windsurf, Copilot, Gemini, Cline
        └── adapters_tests.blood
```

Local state lives under `~/.sweat/`:
- `~/.sweat/index.db` — SQLite cache of registry entries, installed packages, ETag metadata, sync history, MCP tool schemas (`mcp_tools_cache`), probed router models (`router_models`), and Harness failover runs (`harness_runs`)
- `~/.sweat/packages/` — Downloaded package snapshots organized by slug and ref
- `~/.sweat/profiles/` — Instruction Forge Markdown profiles created by `sweat harness forge`
- `~/.sweat/cache/` — Downloaded registry cache files

---

## Roadmap

- **v0.1 — Sweat Agent Hub (Implemented)** — Core CLI (`init`, `update`, `search`, `add`, `list`, `detect`, `import [--no-sync]`, `sync`, `sync --global`), dedicated `sweat-hub` & `sweat-harness` entrypoints, native SQLite index, zero-rate-limit Rust fetcher, adapters for all 13 AI coding agents, GitHub Actions CI & Release workflows, and **Local Web UI (`sweat ui`)** with browser auto-open.
- **v0.2 — Sweat Desktop App (Implemented Scaffold)** — Native Tauri v2 wrapper in `src-tauri/` with dark matte-black window, system tray, automatic `sweat ui` sidecar lifecycle, and cross-platform CI matrix (`.github/workflows/release.yml`).
- **v0.3 — Native Pluggable MCP Gateway (Implemented)** — `sweat serve` (stdio + `--http` `POST /mcp` & `GET /health`), `sweat mcp search|inspect|call`, SQLite tool schema cache (`mcp_tools_cache`), real stdio/HTTP+SSE upstream JSON-RPC 2.0 client, token-saving meta-tools (`sweat_mcp_search`, `sweat_mcp_inspect`, `sweat_mcp_call`), `<server>__<tool>` routing, and optional `generate_image` tool (`--enable-image-tool`).
- **v0.4 — Full Sweat Harness (Implemented)** — Unified `sweat.yaml` schema (`routers`, `workers`, `swarm`, `routing` + `smart_routing`, `mcp_gateway`, `image_workers`), zero-token Smart Probing (`sweat harness probe` -> `router_models`), Smart Hybrid Routing (`--smart-route` / `routing.smart_routing: true`), hybrid `cli-bridge` + `api` execution with Auto-Failover & `git diff` handoff (`sweat harness run` / `sweat run` -> `harness_runs`), local `/v1` OpenAI ↔ Anthropic proxy with SSE streaming (`stream: true`) & Dynamic Context Injection (`sweat harness proxy` + mounted in `sweat ui`), parallel `git worktree` Swarm with safe `--merge` (`sweat harness swarm`), `sweat-mcp-image` multimodal bridge (`Gemini`, `OpenAI`, `fal.ai`, `cli-bridge`), Instruction Forge + community profile bundles (`sweat harness profiles` / `forge` / `publish` / `install-profile`), and live Harness Telemetry / Rollback / Image Studio UI. Remaining platform/external constraints are tracked honestly in [`LIMITATIONS.md`](LIMITATIONS.md).

---

## License

MIT
