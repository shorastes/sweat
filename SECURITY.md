# Security Policy

## Supported Versions

Sweat Hub is currently in active `0.1.x` development. Security fixes are applied to the latest release on the `main` branch.

| Version | Supported |
| :--- | :--- |
| `0.1.x` | Yes |
| `< 0.1.0` | No |

---

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues, discussions, or pull requests.**

Instead, report vulnerabilities privately using **GitHub Private Vulnerability Reporting**:

1. Open the repository's Security Advisories page: [Report a vulnerability](https://github.com/shorastes/sweat/security/advisories/new).
2. Provide as much actionable detail as possible:
   - Affected component (`src/` Blood CLI/server, `fetcher/` Rust binary, `ui/` Web UI, or `src-tauri/` desktop wrapper)
   - Version or commit SHA
   - Step-by-step reproduction instructions or minimal proof of concept
   - Security impact assessment and any suggested remediation

### Response Expectations

- **Acknowledgment**: Within **72 hours** of submission.
- **Triage & Status Update**: Within **7 days**, including confirmation of severity and remediation timeline.
- **Coordinated Disclosure**: Once a fix is verified and released, we will publish a security advisory crediting the reporter (unless anonymity is requested).

---

## Security Architecture

Sweat Hub is designed from the ground up as a **local-first, zero-server developer tool**.

### 1. Zero-Server, Local-First Execution
- Sweat Hub operates with **no hosted backend, no telemetry server, and no user accounts**.
- All configuration manifests (`sweat.yaml`, `~/.sweat/global.yaml`), package caches (`~/.sweat/packages/`), profiles (`~/.sweat/profiles/`), and SQLite indexes (`~/.sweat/index.db`) stay strictly on the local filesystem.
- Built-in local HTTP services (`sweat ui`, `sweat serve --http`, `sweat harness proxy`) bind to loopback (`127.0.0.1`) by default.

### 2. Strict Secret & API Key Isolation
- **Environment variables only**: `GITHUB_TOKEN` and provider credentials referenced via `api_key_env` are read exclusively from OS process environment variables at runtime inside `sweat-fetcher` or worker subprocesses.
- **Never persisted or passed over IPC**: Raw API keys are never written to `sweat.yaml`, SQLite tables, or logs, and are never serialized across the stdin/stdout JSON IPC boundary between `sweat` and `sweat-fetcher`.
- **Active inline-secret rejection**: `sweat-fetcher`'s Protocol v1 request validator (`fetcher/src/protocol.rs`) inspects incoming JSON payloads and rejects requests containing inline credential fields (such as `api_key`, `authorization`, `bearer_token`, `x-goog-api-key`, `fal_key`, or `token`) with `INVALID_REQUEST`.
- **No credential leakage to CDNs**: When downloading remote assets (such as generated images returned via provider CDN URLs), `sweat-fetcher` strips provider authentication headers before fetching external download links.

### 3. Path-Traversal, Archive & Filesystem Guards
- **Tarball extraction (`fetcher/src/archive.rs`)**:
  - Validates raw tar entry paths *before* wrapper stripping or subpath filtering—rejecting `..`, absolute paths, Windows drive prefixes, backslashes, and NUL bytes.
  - Rejects symlinks and hardlinks whose targets are absolute or escape the canonical extraction directory (`dest_dir`).
  - Enforces decompression-bomb ceilings (**20,000 files** and **256 MiB** max extracted size) and computes deterministic SHA-256 tree digests.
- **Static Web UI server (`src/ui/server.blood`)**:
  - Sanitizes every requested asset path through `sanitize_static_path` before joining against `ui_dir`, blocking `..`, absolute paths, and API namespace shadowing, and sets `X-Content-Type-Options: nosniff`.
- **Image generation & preview (`sweat-mcp-image`, `GET /api/images/view`)**:
  - Confines both generated output writes and served image reads strictly inside `project_dir`, rejecting `..` segments and absolute paths.
  - Restricts `GET /api/images/view` to explicit image extensions (`.png`, `.jpg`, `.jpeg`, `.webp`, `.svg`) and responds with `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`.
- **Guarded destructive operations**:
  - Workspace rollback (`POST /api/harness/rollback`) requires explicit `{ "confirm": true }` plus a two-step confirmation in the Web UI, and executes only inside a Git repository.

### 4. Pre-Alpha Blood Language Notice
Sweat Hub's core CLI, MCP gateway, Harness engine, and local HTTP server (`src/`) are written in **[Blood](https://github.com/anomalyco/blood)** (`v0.0.23`), an actively evolving **pre-alpha** programming language. While Blood enforces static type checking and explicit capability boundaries (`needs` / `provide` declarations in `package.blood`), the Blood compiler, standard library, and runtime have not yet undergone a formal third-party security audit.

**Operational recommendation**: Treat `sweat ui`, `sweat serve --http`, and `sweat harness proxy` strictly as **trusted local-machine services** bound to `127.0.0.1` and do not expose their ports directly to public or untrusted networks.
