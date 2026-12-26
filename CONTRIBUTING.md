# Contributing to Sweat Hub

Thank you for your interest in contributing to **Sweat Hub**! Sweat Hub is an open-source, local-first Agent Hub and Meta-Harness written in **Blood**, **Rust**, and **Vanilla JS**.

---

## Architecture Overview

Sweat Hub uses a lean, zero-server hybrid architecture:

| Component | Path | Tech | Responsibility |
| :--- | :--- | :--- | :--- |
| **Core CLI, MCP Gateway, Harness & Local HTTP Server** | `src/` | Blood (`v0.0.23`) | CLI parsing, `sweat.yaml` manifest engine, SQLite cache (`bsqlite`), 12 agent sync adapters, native MCP Gateway (`sweat serve` / `sweat mcp`), Sweat Harness engine (`/v1` proxy, `git worktree` Swarm, Instruction Forge), and local HTTP server (`sweat ui`). |
| **Online Fetcher & Provider Bridge** | `fetcher/` | Rust (2021) | Single-shot HTTPS/TLS helper (`sweat-fetcher`) communicating with `sweat` via Protocol v1 stdin/stdout JSON: ETag registry fetching, single-request GitHub tarball extraction, zero-token router probing, chat completions, and multimodal image generation. |
| **Local Web UI** | `ui/` | HTML5, CSS, Vanilla JS | Zero-framework, zero-build dark-mode dashboard served directly by `sweat ui`. |
| **Desktop App Wrapper** | `src-tauri/` | Rust + Tauri v2 | Optional native window, system tray, and managed `sweat ui` sidecar lifecycle. |

---

## Prerequisites

- **Rust toolchain** (`stable` `rustc` & `cargo`) — required for `fetcher/` and optional `src-tauri/`.
- **Blood compiler `v0.0.23`** (`blood --version`) and **Clang** (`clang`) — required for `src/`.
  - Download Linux x86_64 releases from [anomalyco/blood](https://github.com/anomalyco/blood/releases/tag/v0.0.23).
  - On **Windows**, run Blood commands inside **WSL2 Ubuntu** (`wsl -d Ubuntu -- blood ...`); `sweat` invokes `fetcher/target/release/sweat-fetcher.exe` with automatic `/mnt/<drive>/...` path translation.
- **Node.js 22+** (optional) — used in CI for `node --check ui/app.js` and validating `examples/registry.json`.

---

## Building & Running Tests

### 1. Rust Fetcher (`fetcher/`)

```bash
cd fetcher
cargo test
cargo build --release
cd ..
```

### 2. Blood CLI & Test Suite (`src/`)

```bash
# Fetch Blood package dependencies (yaml, bsqlite, http)
blood pkg fetch

# Static type & capability check
blood check

# Lint (must pass with 0 lint findings)
blood lint

# Full unit & integration test suite
blood test

# Build all three CLI binaries
blood build sweat.main -o ./sweat
blood build sweat.hub.main -o ./sweat-hub
blood build sweat.harness.main -o ./sweat-harness
```

Smoke-test the compiled binaries:

```bash
./sweat --version
./sweat-hub --help
./sweat-harness --help
```

### 3. Web UI & Registry Validation (`ui/` & `examples/`)

```bash
node --check ui/app.js
node -e 'const d = JSON.parse(require("fs").readFileSync("examples/registry.json", "utf8")); if (!Array.isArray(d.items)) process.exit(1); console.log("OK:", d.items.length, "items");'
```

---

## Code Style & Engineering Rules

### Blood (`src/`)
- **Zero lint findings**: Always run `blood check`, `blood lint`, and `blood test` before opening a PR.
- **Explicit capabilities**: Declare exact `needs { ... }` effects on functions and keep `provide { std.sys.Host }` strictly at CLI entrypoints (`src/main.blood`, `src/hub_main.blood`, `src/harness_main.blood`).
- **Deterministic & non-destructive writes**: Sync adapters must write instructions only inside managed markers (`<!-- sweat:start -->` / `<!-- sweat:end -->`, or `# sweat:start` / `# sweat:end` for YAML) so user-written content outside markers is never lost.
- **Backwards-compatible manifests**: Keep `sweat.yaml` parsing deterministic and backwards-compatible with Hub-only manifests.

### Rust (`fetcher/`)
- **No `unsafe` code** and no raw secrets in JSON IPC. API keys (`GITHUB_TOKEN` or `api_key_env`) must be read exclusively from OS environment variables at runtime.
- Keep `cargo test` at **0 warnings** and maintain strict path-traversal, symlink-escape, and decompression-bomb guards in `fetcher/src/archive.rs` and `fetcher/src/protocol.rs`.
- Use pure-Rust TLS (`rustls` + `rustls-rustcrypto`) without OpenSSL system dependencies.

### Web UI (`ui/`)
- **Zero frameworks, zero build step**: Plain HTML5, CSS custom properties, and ES2022 Vanilla JS inside the `(() => { "use strict"; ... })()` IIFE in `ui/app.js`.
- **XSS safety**: Escape every untrusted or dynamic string with `escapeHtml(...)` before inserting into HTML templates.
- **Design consistency**: Preserve the matte-black (`#0A0A0B` / `#141416` / `#27272A`) and restrained Blood Crimson (`#DC2626` / `#E11D48`) design system. Keep all DOM IDs unique and matched between `ui/index.html` and `ui/app.js`.

---

## Adding a New Agent Sync Adapter

Sweat Hub currently ships **12 native coding-agent adapters** in `src/adapters/`. To add a new target:

1. **Register target metadata** in `src/adapters/providers.blood`:
   - Add the canonical target ID to `SUPPORTED_TARGETS_LIST`.
   - Map friendly aliases (e.g., `"my-agent"`, `"My Agent"`) in `canonical_target(...)`.
   - Return its native project paths (`instructions_file`, `skills_dir`, `plugins_dir`, `mcp_path`) in `target_layout(...)`.
   - Add a `JsonProviderSpec` entry for JSON-based MCP configs, or implement a dedicated adapter module (like `src/adapters/codex.blood` for TOML or the Hermes YAML handler) when the target uses a custom format.
2. **Reuse shared helpers** from `src/adapters/common.blood` for managed Markdown sections, skill/plugin directory projection, and atomic config updates—skipping any item where `enabled: false`.
3. **Wire auto-detection & import** in `src/core/global.blood` so `sweat detect`, `sweat import <agent>`, and `sweat sync --global` recognize the new agent's project and machine-global directories.
4. **Add UI catalog metadata** in `SYNC_PROVIDERS` inside `ui/app.js` and update badge counts in `ui/index.html` if needed.
5. **Add tests** in `src/adapters/adapters_tests.blood` covering fresh sync, non-destructive preservation of user text outside Sweat markers, and disabled-item exclusion.

---

## Submitting Community Profiles & Skills to `shorastes/sweat-registry`

Community skills, instructions, plugins, MCP server definitions, and Instruction Forge profiles live in the public registry repository [`shorastes/sweat-registry`](https://github.com/shorastes/sweat-registry) (`registry.json`, `schema_version: 1`).

### Option A — Export a Profile PR Bundle via CLI or Web UI

1. Forge or refine a local profile:
   ```bash
   sweat harness forge my-profile --area backend --description "Concise backend engineering rules"
   ```
2. Generate a PR-ready `sweat-registry` bundle (entry JSON + Markdown + `gh pr create` steps):
   ```bash
   sweat harness publish my-profile --out ./bundle
   ```
   Or click **Export PR Bundle** on any profile card in `sweat ui` → **Harness** → **Instruction Forge**, then click **Copy JSON**.
3. Fork [`shorastes/sweat-registry`](https://github.com/shorastes/sweat-registry), add your Markdown file and append the generated entry to `registry.json`, and open a Pull Request.

### Option B — Submit a Skill, Instruction, Plugin, or MCP Entry Manually

Follow the `schema_version: 1` item format shown in [`examples/registry.json`](examples/registry.json):

```json
{
  "id": "my-skill",
  "kind": "skill",
  "name": "My Skill",
  "description": "One-sentence description of what this package provides.",
  "source": "github:owner/repo@main/skills/my-skill",
  "repo": "owner/repo",
  "ref": "main",
  "path": "skills/my-skill",
  "tags": ["topic", "workflow"],
  "homepage": "https://github.com/owner/repo"
}
```

Make sure the referenced GitHub path is publicly accessible, includes a valid `SKILL.md` or Markdown entrypoint, and uses an OSI-approved license.

---

## Pull Request Checklist

Before requesting a review, verify that:

- [ ] Changes are focused on a single feature, bug fix, or documentation update.
- [ ] Commit messages and PR title follow Conventional Commits (`feat(...)`, `fix(...)`, `docs(...)`, `test(...)`, `chore(...)`).
- [ ] `blood check`, `blood lint` (**0 lint findings**), and `blood test` pass.
- [ ] `cargo test` in `fetcher/` passes with 0 warnings (if Rust code was modified).
- [ ] `node --check ui/app.js` passes and DOM IDs match (if `ui/` was modified).
- [ ] Relevant documentation (`README.md`, `LIMITATIONS.md`, `CHANGELOG.md`) is updated when CLI flags, API contracts, or supported targets change.
- [ ] No API keys, `.env` files, or compiled local binaries are committed.

---

## License

By contributing to Sweat Hub, you agree that your contributions will be licensed under the [MIT License](LICENSE).
