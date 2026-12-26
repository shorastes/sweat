# Sweat Hub Desktop App (Tauri v2)

Native, **100% self-contained** desktop shell for **Sweat Hub**, built with **Tauri v2**. Release installers bundle the native `sweat(.exe)` CLI sidecar, `sweat-fetcher(.exe)`, and static `ui/` assets directly inside the app package—no terminal, WSL, or separate fetcher install required. It renders a dark matte-black window (`#0A0A0B`) and provides a system tray icon (`Open Sweat Hub`, `Quit`).

---

## Prerequisites (Building from Source)

### Common (All Platforms)

1. **Rust toolchain** (`rustc` / `cargo` 1.77.2+): install via [rustup.rs](https://rustup.rs/).
2. **Tauri CLI v2**:
   ```bash
   cargo install tauri-cli --version "^2"
   ```
3. **Sweat CLI (`sweat`) and Fetcher (`sweat-fetcher`)**: build from the repository root and stage them into `src-tauri/binaries/` before `cargo tauri build`:
   ```bash
   cd fetcher && cargo build --release && cd ..
   blood build sweat.main -o ./src-tauri/binaries/sweat
   cp ./fetcher/target/release/sweat-fetcher ./src-tauri/binaries/sweat-fetcher
   ```
   *(On Windows, build `sweat.exe` and `sweat-fetcher.exe` into `src-tauri/binaries/`.)*

### Windows

- **Microsoft Edge WebView2 Runtime** (pre-installed on Windows 10 1803+ and Windows 11; otherwise install from [Microsoft WebView2](https://developer.microsoft.com/en-us/microsoft-edge/webview2/)).
- **Microsoft C++ Build Tools** (Visual Studio Build Tools with the *Desktop development with C++* workload) and **LLVM (`clang.exe` + `lld-link.exe`)** when compiling `sweat.exe` with Blood.
- *(Optional WSL2 dev fallback)* If `sweat` was compiled inside WSL2 Ubuntu (ELF binary at `../sweat`), Sweat Hub Desktop still falls back to `wsl.exe` when no native `sweat.exe` is present. You can configure this explicitly via `SWEAT_USE_WSL=1` and `SWEAT_WSL_DISTRO=Ubuntu`.

### macOS

- **Xcode Command Line Tools**:
  ```bash
  xcode-select --install
  ```

### Linux (Debian / Ubuntu)

Install WebKitGTK 4.1 and tray/packaging libraries:

```bash
sudo apt-get update
sudo apt-get install -y \
  libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev \
  patchelf
```

---

## Startup Lifecycle

What happens on launch:
1. Opens the native `1280x820` (min `960x640`) dark `#0A0A0B` window and creates the system tray (`Open Sweat Hub`, `Quit`).
2. Allocates a fresh ephemeral loopback port (`127.0.0.1:0`) unless `SWEAT_PORT` is explicitly set (guaranteeing the desktop app never attaches to a stale terminal server on port `3333`).
3. Discovers bundled `<resource_dir>/binaries/sweat(.exe)`, `<resource_dir>/binaries/sweat-fetcher(.exe)`, and `<resource_dir>/ui/` first (falling back to repository paths or `PATH` in development).
4. Ensures the user's writable Sweat home (`<USERPROFILE>\.sweat` on Windows, `~/.sweat` on macOS/Linux) exists, sets it as the sidecar working directory, and passes `--home`, `--manifest <home>/global.yaml`, `--fetcher`, and `--ui-dir` explicitly so read-only install directories (`C:\Program Files\Sweat Hub`, `/Applications/Sweat Hub.app`) are never written to.
5. Polls `/api/status` (up to 10 seconds, `100 × 100ms`) until `200 OK`, then navigates the WebView to `http://127.0.0.1:<port>`.
6. Cleanly terminates and reaps the managed `sweat` sidecar child process when the window or app exits (no orphan processes).

---

## Development & Production Installers

Run inside `src-tauri/`:

```bash
# Development
cargo tauri dev

# Production installers (all targets for current OS)
cargo tauri build
```

Configured bundle targets (`tauri.conf.json`):
- **Windows**: `nsis` (`.exe` installer) and `msi` (`.msi` installer)
- **Linux**: `appimage` (`.AppImage`) and `deb` (`.deb`)
- **macOS**: `dmg` (`.dmg`)

---

## Environment Overrides

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `SWEAT_BIN` | bundled `binaries/sweat(.exe)` | Explicit path to the `sweat` / `sweat.exe` CLI binary |
| `SWEAT_FETCHER` | bundled `binaries/sweat-fetcher(.exe)` | Explicit path to the `sweat-fetcher` / `sweat-fetcher.exe` helper |
| `SWEAT_UI_DIR` | bundled `ui/` (`../ui` in dev) | Explicit path to static UI assets passed via `--ui-dir` |
| `SWEAT_HOME` | `<USERPROFILE>\.sweat` / `~/.sweat` | Writable Sweat home directory passed via `--home` and used as working directory |
| `SWEAT_MANIFEST` | `<SWEAT_HOME>/global.yaml` | Manifest path passed via `--manifest` |
| `SWEAT_PORT` | ephemeral (`127.0.0.1:0`) | Pin a fixed local port (attaches if healthy, otherwise spawns on that port) |
| `SWEAT_USE_WSL` | fallback only if no native `sweat.exe` | Set to `1`/`true` to force WSL sidecar on Windows, or `0`/`false` to disable fallback |
| `SWEAT_WSL_DISTRO` | default WSL distro | Explicit WSL distribution name (for example `Ubuntu`) |
