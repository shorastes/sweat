<p align="center">
  <img src="ui/assets/logo.svg" alt="Sweat Hub" width="88" height="88" />
</p>

<h1 align="center">Sweat Hub</h1>

<p align="center">
  <strong>Written in Blood and Sweat</strong>
</p>

**Sweat Hub** is an open-source, local-first, zero-server **Agent Hub** for managing and syncing coding-agent instructions, skills, plugins, and MCP servers across **OpenCode**, **Codex**, and **Claude Code** from a single declarative `sweat.yaml` manifest.

No hosted backend. No vendor lock-in. No duplicated configs scattered across `.opencode/`, `.agents/`, `.codex/`, `.claude/`, `AGENTS.md`, `CLAUDE.md`, `opencode.json`, and `.mcp.json`.

---

## Why Sweat Hub?

Modern coding agents each expect their own directory layout and configuration format:

| Target | Instructions | Skills | MCP Servers |
| :--- | :--- | :--- | :--- |
| **OpenCode** | `AGENTS.md` (managed section) | `.opencode/skills/<id>/SKILL.md` | `opencode.json` (`mcp`) |
| **Codex** | `AGENTS.md` (managed section) | `.agents/skills/<id>/SKILL.md` | `.codex/config.toml` (`[mcp_servers.<id>]`) |
| **Claude Code** | `CLAUDE.md` (managed section) | `.claude/skills/<id>/SKILL.md` | `.mcp.json` (`mcpServers`) |

Sweat Hub keeps **one source of truth** (`sweat.yaml`) in your repository, caches packages locally in `~/.sweat/`, indexes registries in a local SQLite database for instant offline search, and cleanly renders only `enabled: true` items for whichever agent you target.

---

## Architecture

Sweat Hub uses a lean hybrid architecture pairing **[Blood](https://github.com/anomalyco/blood)** with a dedicated **Rust** fetcher binary:

```text
+-------------------------------------------------------------------+
|  sweat (Blood)                                                    |
|  - CLI & argument parsing        (src/main.blood, src/core/)      |
|  - sweat.yaml manifest engine    (src/core/manifest.blood)        |
|  - Local SQLite index (bsqlite)  (~/.sweat/index.db)              |
|  - Agent sync adapters           (src/adapters/{opencode,codex,   |
|                                   claude}.blood)                  |
|  - Local HTTP server & Web UI    (src/ui/, ui/)                   |
+-------------------------------+-----------------------------------+
                                |
                    stdin / stdout JSON (protocol v1)
                                |
+-------------------------------v-----------------------------------+
|  sweat-fetcher (Rust)                                             |
|  - Single-shot HTTPS/TLS helper  (fetcher/)                       |
|  - ETag conditional registry fetch                                |
|  - Raw file & single-request tarball extraction                   |
|  - Optional GITHUB_TOKEN read directly from environment           |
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

2. **Build the Blood CLI (`sweat`)**:
   ```bash
   blood build sweat.main -o ./sweat
   ```
   *(On Windows without native LLVM/MSVC SDK, run `wsl -d Ubuntu -- blood build sweat.main -o ./sweat` in WSL2 — WSL invokes `fetcher/target/release/sweat-fetcher.exe` directly.)*

   `sweat` automatically discovers `sweat-fetcher` next to the binary, in `./fetcher/target/release/`, `./fetcher/target/debug/`, or on `PATH` (or explicitly via `--fetcher <path>`).

3. **Run tests**:
   ```bash
   # Rust fetcher unit & integration tests
   cd fetcher && cargo test && cd ..

   # Blood core, UI & adapter tests
   blood test
   ```

---

## CLI Commands (v0.1)

All commands support global flags:
- `--manifest <path>` — path to `sweat.yaml` (default: `./sweat.yaml`)
- `--home <dir>` — Sweat local data directory (default: `~/.sweat`)
- `--fetcher <path>` — explicit path to `sweat-fetcher` binary

### `sweat init`
Initialize a new `sweat.yaml` manifest in the current directory and set up `~/.sweat/` (`index.db`, `packages/`, `cache/`).

```bash
sweat init
```

### `sweat update`
Fetch the configured community registry into `~/.sweat/index.db` using ETag caching.

```bash
sweat update
```

### `sweat search <term>`
Search skills, instructions, plugins, and MCP servers instantaneously against your local SQLite index (works completely offline).

```bash
sweat search blood
sweat search mcp
```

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

### `sweat sync <opencode|codex|claude>`
Export all **enabled** (`enabled: true`) instructions, skills, and MCP server configurations into the target agent's native project files. Disabled items (`enabled: false`) are skipped without removing them from `sweat.yaml`.

```bash
sweat sync opencode
sweat sync codex
sweat sync claude
```

> **Non-destructive instructions**: When updating `AGENTS.md` or `CLAUDE.md`, Sweat Hub writes strictly inside `<!-- sweat:start -->` / `<!-- sweat:end -->` managed markers, preserving any hand-written repository notes outside those markers.

### `sweat ui [--port 3333]`
Launch the built-in local dark-mode web dashboard directly from the native Blood HTTP server (`http://localhost:3333`) — zero cloud backend, zero Node.js runtime, and zero frontend build step.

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

---

## Local Web UI (`sweat ui`)

Phase 3 ships an embedded developer-first dark-mode interface served straight from `sweat` via Blood's native `http` package. Static assets live in [`ui/`](ui/) (plain HTML5, CSS, and Vanilla JS) and talk to a local JSON REST API backed by the exact same `sweat.yaml`, SQLite index, `sweat-fetcher`, and sync adapters as the CLI.

### Views

- **Installed** — Compact overview of all instructions, skills, plugins, and MCP servers with category filter pills, live search, crimson enable/disable toggles (persisted immediately to `sweat.yaml`), and a slide-over **Inspector Drawer** to read `SKILL.md` / instruction Markdown or formatted MCP JSON configs.
- **Explore** — Instant search across the local SQLite registry cache alongside a **Direct GitHub Install** bar (`github:owner/repo[@ref][/path]`) and 1-click **Update Registry** refresh.
- **MCPs** — Dedicated view for configured MCP servers showing stdio commands / remote URLs, inline toggles, and quick JSON inspection.
- **Sync** — 1-click sync cards for **OpenCode**, **Codex**, and **Claude Code** paired with a monospace activity log listing every written or updated project file.

### Local REST API

All endpoints return JSON envelopes (`{ "ok": true, "data": ... }` or `{ "ok": false, "error": { "code", "message" } }`):

| Endpoint | Description |
| :--- | :--- |
| `GET /api/status` | Version, manifest/home/project paths, registry URL, fetcher readiness, and active/total counts |
| `GET /api/items` | All items from `sweat.yaml` combined with local install state and MCP server details |
| `GET /api/item/content?kind=<kind>&id=<id>` | Entrypoint Markdown (`SKILL.md`, instructions) or pretty-printed MCP JSON for the inspector drawer |
| `POST /api/toggle` | Toggle an item (`{ "kind", "id", "enabled" }`) and persist immediately to `sweat.yaml` |
| `GET /api/search?q=<term>` | Search cached SQLite `registry_entries` (empty `q` lists all cached entries) |
| `POST /api/add` | Install a registry ID or direct GitHub source (`{ "source" }`) via `sweat-fetcher` |
| `POST /api/sync` | Run the target adapter (`{ "target": "opencode" \| "codex" \| "claude" }`) and return written files |
| `POST /api/update` | Refresh `registry.json` via ETag or local `file://` path and update SQLite `registry_entries` |

---

## Manifest & Registry Examples

See the complete, ready-to-use examples in [`examples/`](examples/):

- [`examples/sweat.yaml`](examples/sweat.yaml) — Full project manifest with `version: 1`, `registry`, `instructions`, `skills` (including the official Blood skill `github:anomalyco/blood@dev/skills/blood`), `plugins`, `mcp_servers`, and `enabled: true/false` toggles.
- [`examples/registry.json`](examples/registry.json) — Sample `schema_version: 1` community registry compatible with `sweat update` and `sweat search`.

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
├── ui/                       # Local Web UI (zero build step)
│   ├── index.html            # Dark-mode dashboard shell
│   ├── styles.css            # Matte-black & crimson developer theme
│   ├── app.js                # Vanilla JS client for the local REST API
│   └── assets/
│       └── logo.svg          # Transparent SVG brand mark & favicon
└── src/
    ├── main.blood            # CLI entrypoint
    ├── types.blood           # Shared data types
    ├── core/                 # CLI, manifest, SQLite store, fetcher bridge
    ├── ui/                   # Native Blood HTTP server & REST API (`sweat ui`)
    │   ├── server.blood      # HTTP router, static assets & /api/* handlers
    │   └── server_tests.blood
    └── adapters/             # Target agent exporters
        ├── common.blood      # Shared path, managed-section, JSON/TOML helpers
        ├── opencode.blood    # OpenCode adapter (AGENTS.md, .opencode/skills, opencode.json)
        ├── codex.blood       # Codex adapter (AGENTS.md, .agents/skills, .codex/config.toml)
        ├── claude.blood      # Claude Code adapter (CLAUDE.md, .claude/skills, .mcp.json)
        └── adapters_tests.blood
```

Local state lives under `~/.sweat/`:
- `~/.sweat/index.db` — SQLite cache of registry entries, installed packages, ETag metadata, and sync history
- `~/.sweat/packages/` — Downloaded package snapshots organized by slug and ref
- `~/.sweat/cache/` — Downloaded registry cache files

---

## Roadmap

- **v0.1 (Current)** — Core CLI (`init`, `update`, `search`, `add`, `list`, `sync`), native SQLite index, zero-rate-limit Rust fetcher, adapters for OpenCode, Codex, and Claude Code, and the **Local Web UI (`sweat ui`)** served natively by Blood with zero build step (Phase 3).
- **v0.2 — Local MCP Gateway (`sweat serve`)** — Expose all enabled `mcp_servers` from `sweat.yaml` through a unified local MCP multiplexer with centralized environment injection, health checks, and tool routing.

---

## License

MIT
