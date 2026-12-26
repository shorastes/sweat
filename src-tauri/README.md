# Sweat Hub Desktop App (Tauri v2)

Native desktop shell for **Sweat Hub**, built with **Tauri v2**. It wraps the local Web UI (`../ui`), automatically manages the `sweat` CLI sidecar (`sweat ui --port 3333 --no-open`), renders a dark matte-black window (`#0A0A0B`), and provides a system tray icon (`Open Sweat Hub`, `Quit`).

---

## Prerequisites

### Common (All Platforms)

1. **Rust toolchain** (`rustc` / `cargo` 1.77.2+): install via [rustup.rs](https://rustup.rs/).
2. **Tauri CLI v2**:
   ```bash
   cargo install tauri-cli --version "^2"
   ```
3. **Sweat CLI (`sweat`) and Fetcher (`sweat-fetcher`)**: build from the repository root so the desktop app can launch the local sidecar:
   ```bash
   cd fetcher && cargo build --release && cd ..
   blood build sweat.main -o ./sweat
   ```

### Windows

- **Microsoft Edge WebView2 Runtime** (pre-installed on Windows 10 1803+ and Windows 11; otherwise install from [Microsoft WebView2](https://developer.microsoft.com/en-us/microsoft-edge/webview2/)).
- **Microsoft C++ Build Tools** (Visual Studio Build Tools with the *Desktop development with C++* workload).
- *(Optional WSL2 sidecar)* If `sweat` was compiled inside WSL2 Ubuntu (ELF binary at `../sweat`), Sweat Hub Desktop automatically falls back to `wsl.exe` when no native `sweat.exe` is present. You can configure this explicitly via `SWEAT_USE_WSL=1` and `SWEAT_WSL_DISTRO=Ubuntu`.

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
  librsvg2-dev
```

---

## Development

From the `src-tauri/` directory (or using `--manifest-path` from the repository root):

```bash
cd src-tauri
cargo tauri dev
```

What happens on startup:
1. Opens the native `1280x820` (min `960x640`) dark `#0A0A0B` window and creates the system tray (`Open Sweat Hub`, `Quit`).
2. Checks whether a Sweat Hub server is already healthy at `http://127.0.0.1:3333/api/status`.
3. If not running, spawns `sweat ui --host 127.0.0.1 --port 3333 --no-open` (auto-discovering `sweat`/`sweat.exe` adjacent to the executable, in the repository root, or on `PATH`, with optional WSL fallback on Windows).
4. Waits briefly for `/api/status` to return `200 OK`, then navigates the WebView to `http://127.0.0.1:3333`.
5. Cleanly terminates and reaps the managed `sweat` sidecar child process when the window or app exits (no orphan processes).

---

## Production Build & Installers

Run inside `src-tauri/`:

```bash
cargo tauri build
```

Configured bundle targets (`tauri.conf.json`):
- **Windows**: `nsis` (`.exe` installer) and `msi` (`.msi` installer)
- **Linux**: `appimage` (`.AppImage`) and `deb` (`.deb`)
- **macOS**: `dmg` (`.dmg`)

To build a specific target for the current OS:

```bash
# Windows
cargo tauri build --bundles nsis,msi

# Linux
cargo tauri build --bundles appimage,deb

# macOS
cargo tauri build --bundles dmg
```

---

## Environment Overrides

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `SWEAT_BIN` | auto-discovered | Explicit path to the `sweat` / `sweat.exe` CLI binary |
| `SWEAT_PORT` | `3333` | Local port passed to `sweat ui --port <port>` |
| `SWEAT_UI_DIR` | auto-discovered (`../ui`) | Explicit path to static UI assets passed via `--ui-dir` |
| `SWEAT_USE_WSL` | auto on Windows | Set to `1`/`true` to force WSL sidecar, or `0`/`false` to disable fallback |
| `SWEAT_WSL_DISTRO` | default WSL distro | Explicit WSL distribution name (for example `Ubuntu`) |
