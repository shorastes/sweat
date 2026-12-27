use std::env;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, RunEvent, Url, WindowEvent};

const DEFAULT_HOST: &str = "127.0.0.1";
const DEFAULT_PORT: u16 = 3333;
const HEALTH_POLL_ATTEMPTS: usize = 100;
const HEALTH_POLL_INTERVAL: Duration = Duration::from_millis(100);
const HEALTH_IO_TIMEOUT: Duration = Duration::from_millis(250);

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// Holds the managed `sweat ui` child process so it is always terminated on exit.
#[derive(Default)]
pub struct SidecarState {
    child: Mutex<Option<Child>>,
}

impl SidecarState {
    fn set_child(&self, child: Child) {
        if let Ok(mut guard) = self.child.lock() {
            if let Some(mut previous) = guard.take() {
                terminate_child(&mut previous);
            }
            *guard = Some(child);
        }
    }

    fn terminate(&self) {
        if let Ok(mut guard) = self.child.lock() {
            if let Some(mut child) = guard.take() {
                terminate_child(&mut child);
            }
        }
    }

    fn has_exited(&self) -> bool {
        if let Ok(mut guard) = self.child.lock() {
            if let Some(child) = guard.as_mut() {
                return matches!(child.try_wait(), Ok(Some(_)));
            }
        }
        false
    }
}

impl Drop for SidecarState {
    fn drop(&mut self) {
        self.terminate();
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum PortResolution {
    /// Explicit `SWEAT_PORT` set by caller: attach if already healthy, else spawn on this port.
    Explicit(u16),
    /// Fresh ephemeral loopback port allocated via `TcpListener::bind("127.0.0.1:0")`:
    /// always spawn our bundled sidecar and never reuse a stale server on `:3333`.
    Ephemeral(u16),
}

impl PortResolution {
    fn port(self) -> u16 {
        match self {
            Self::Explicit(p) | Self::Ephemeral(p) => p,
        }
    }

    fn allow_attach_existing(self) -> bool {
        matches!(self, Self::Explicit(_))
    }
}

struct SidecarLaunchConfig {
    ui_dir: Option<PathBuf>,
    fetcher: Option<PathBuf>,
    home_dir: Option<PathBuf>,
    manifest_path: Option<PathBuf>,
}

fn terminate_child(child: &mut Child) {
    let _ = child.kill();
    let _ = child.wait();
}

fn shutdown_sidecar(app: &AppHandle) {
    if let Some(state) = app.try_state::<SidecarState>() {
        state.terminate();
    }
}

fn allocate_ephemeral_port() -> Option<u16> {
    let listener = TcpListener::bind((DEFAULT_HOST, 0)).ok()?;
    let port = listener.local_addr().ok()?.port();
    if port == 0 {
        None
    } else {
        Some(port)
    }
}

fn resolve_port_from_env(sweat_port_env: Option<&str>) -> PortResolution {
    if let Some(port) = sweat_port_env.and_then(parse_port) {
        return PortResolution::Explicit(port);
    }
    PortResolution::Ephemeral(allocate_ephemeral_port().unwrap_or(DEFAULT_PORT))
}

fn resolve_port() -> PortResolution {
    let raw = env::var("SWEAT_PORT").ok();
    resolve_port_from_env(raw.as_deref())
}

fn parse_port(raw: &str) -> Option<u16> {
    let port = raw.trim().parse::<u16>().ok()?;
    if port == 0 {
        None
    } else {
        Some(port)
    }
}

#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn parse_bool_env(raw: &str) -> Option<bool> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "1" | "true" | "yes" | "on" => Some(true),
        "0" | "false" | "no" | "off" => Some(false),
        _ => None,
    }
}

fn sidecar_url(port: u16) -> String {
    format!("http://{DEFAULT_HOST}:{port}")
}

fn is_http_200_status(response: &str) -> bool {
    let Some(status_line) = response.lines().next() else {
        return false;
    };
    let mut parts = status_line.split_whitespace();
    let Some(version) = parts.next() else {
        return false;
    };
    let Some(code) = parts.next() else {
        return false;
    };
    version.starts_with("HTTP/1.") && code == "200"
}

fn is_sidecar_healthy(port: u16) -> bool {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    let Ok(mut stream) = TcpStream::connect_timeout(&addr, HEALTH_IO_TIMEOUT) else {
        return false;
    };
    let _ = stream.set_read_timeout(Some(HEALTH_IO_TIMEOUT));
    let _ = stream.set_write_timeout(Some(HEALTH_IO_TIMEOUT));

    let req = format!(
        "GET /api/status HTTP/1.1\r\nHost: {DEFAULT_HOST}:{port}\r\nConnection: close\r\n\r\n"
    );
    if stream.write_all(req.as_bytes()).is_err() {
        return false;
    }

    let mut buf = [0u8; 256];
    match stream.read(&mut buf) {
        Ok(n) if n > 0 => {
            let head = String::from_utf8_lossy(&buf[..n]);
            is_http_200_status(&head)
        }
        _ => false,
    }
}

fn is_elf_binary(path: &Path) -> bool {
    let Ok(mut file) = File::open(path) else {
        return false;
    };
    let mut magic = [0u8; 4];
    matches!(file.read_exact(&mut magic), Ok(()) if &magic == b"\x7fELF")
}

/// Strips Windows verbatim path prefixes (`\\?\` / `\\?\UNC\`) produced by `Path::canonicalize`
/// so CLI arguments passed to `sweat` / `sweat-fetcher` stay standard paths.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn strip_verbatim_prefix_str(raw: &str) -> String {
    if let Some(rest) = raw.strip_prefix(r"\\?\UNC\") {
        format!(r"\\{rest}")
    } else if let Some(rest) = raw.strip_prefix(r"\\?\") {
        rest.to_string()
    } else {
        raw.to_string()
    }
}

fn clean_path_for_cli(path: PathBuf) -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        let raw = path.to_string_lossy();
        if raw.starts_with(r"\\?\") {
            return PathBuf::from(strip_verbatim_prefix_str(&raw));
        }
    }
    path
}

/// Converts a filesystem path into a CLI argument string with forward slashes (`/`)
/// and any Windows verbatim prefix (`\\?\`) stripped so Blood's `std.path` handles
/// it uniformly on native Windows and POSIX hosts.
fn path_to_forward_slash_arg(path: &Path) -> String {
    let raw = path.to_string_lossy();
    let stripped = strip_verbatim_prefix_str(&raw);
    stripped.replace('\\', "/")
}

/// Converts a Windows path such as `C:\Users\me\Sweat\sweat` to `/mnt/c/Users/me/Sweat/sweat`.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn windows_path_to_wsl(path: &Path) -> Option<String> {
    let raw = path.to_string_lossy();
    let stripped = raw.strip_prefix(r"\\?\").unwrap_or(&raw);
    let bytes = stripped.as_bytes();
    if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
        let drive = (bytes[0] as char).to_ascii_lowercase();
        let rest = stripped[2..].replace('\\', "/");
        if rest.is_empty() {
            return Some(format!("/mnt/{drive}"));
        }
        let normalized = if rest.starts_with('/') {
            rest
        } else {
            format!("/{rest}")
        };
        Some(format!("/mnt/{drive}{normalized}"))
    } else if stripped.starts_with('/') {
        Some(stripped.to_string())
    } else {
        None
    }
}

fn push_unique_dir(dirs: &mut Vec<PathBuf>, dir: PathBuf) {
    let cleaned = clean_path_for_cli(dir);
    if !dirs.iter().any(|existing| existing == &cleaned) {
        dirs.push(cleaned);
    }
}

/// Bundled resource roots checked first so installed apps always launch their own
/// packaged `binaries/sweat(.exe)`, `binaries/sweat-fetcher(.exe)`, and `ui/`.
fn bundled_base_dirs(app: &AppHandle) -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    if let Ok(resource_dir) = app.path().resource_dir() {
        push_unique_dir(&mut dirs, resource_dir);
    }
    if let Ok(exe_path) = env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            push_unique_dir(&mut dirs, exe_dir.to_path_buf());
        }
    }
    dirs
}

fn candidate_base_dirs(app: &AppHandle) -> Vec<PathBuf> {
    let mut dirs = bundled_base_dirs(app);
    if let Ok(exe_path) = env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            if let Some(parent) = exe_dir.parent() {
                push_unique_dir(&mut dirs, parent.to_path_buf());
                if let Some(grandparent) = parent.parent() {
                    push_unique_dir(&mut dirs, grandparent.to_path_buf());
                    if let Some(repo_root) = grandparent.parent() {
                        push_unique_dir(&mut dirs, repo_root.to_path_buf());
                    }
                }
            }
        }
    }
    if let Ok(cwd) = env::current_dir() {
        push_unique_dir(&mut dirs, cwd.clone());
        if let Some(parent) = cwd.parent() {
            push_unique_dir(&mut dirs, parent.to_path_buf());
        }
    }
    dirs
}

fn discover_ui_dir(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(explicit) = env::var("SWEAT_UI_DIR") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            let p = clean_path_for_cli(PathBuf::from(trimmed));
            if p.join("index.html").is_file() {
                return Some(p);
            }
        }
    }

    for base in candidate_base_dirs(app) {
        let ui = base.join("ui");
        if ui.join("index.html").is_file() {
            return Some(clean_path_for_cli(ui));
        }
    }
    None
}

fn find_in_path(binary_name: &str) -> Option<PathBuf> {
    let path_var = env::var_os("PATH")?;
    for dir in env::split_paths(&path_var) {
        let candidate = dir.join(binary_name);
        if candidate.is_file() {
            return Some(clean_path_for_cli(candidate));
        }
    }
    None
}

fn is_usable_native_binary(path: &Path) -> bool {
    path.is_file() && !(cfg!(target_os = "windows") && is_elf_binary(path))
}

fn discover_native_sweat(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(explicit) = env::var("SWEAT_BIN") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            let p = clean_path_for_cli(PathBuf::from(trimmed));
            if is_usable_native_binary(&p) {
                return Some(p);
            }
        }
    }

    let names: &[&str] = if cfg!(target_os = "windows") {
        &["sweat.exe"]
    } else {
        &["sweat"]
    };

    // 1. Check bundled `<resource_dir>/binaries/` and `<exe_dir>/binaries/` FIRST.
    for base in bundled_base_dirs(app) {
        for name in names {
            let candidate = base.join("binaries").join(name);
            if is_usable_native_binary(&candidate) {
                return Some(clean_path_for_cli(candidate));
            }
        }
    }

    // 2. Fallback to repo/dev/adjacent locations.
    for base in candidate_base_dirs(app) {
        for name in names {
            let in_binaries = base.join("binaries").join(name);
            if is_usable_native_binary(&in_binaries) {
                return Some(clean_path_for_cli(in_binaries));
            }
            let direct = base.join(name);
            if is_usable_native_binary(&direct) {
                return Some(clean_path_for_cli(direct));
            }
        }
    }

    // 3. Fallback to PATH.
    for name in names {
        if let Some(found) = find_in_path(name) {
            if is_usable_native_binary(&found) {
                return Some(found);
            }
        }
    }

    None
}

fn discover_fetcher(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(explicit) = env::var("SWEAT_FETCHER") {
        let trimmed = explicit.trim();
        if !trimmed.is_empty() {
            let p = clean_path_for_cli(PathBuf::from(trimmed));
            if is_usable_native_binary(&p) {
                return Some(p);
            }
        }
    }

    let names: &[&str] = if cfg!(target_os = "windows") {
        &["sweat-fetcher.exe"]
    } else {
        &["sweat-fetcher"]
    };

    // 1. Check bundled `<resource_dir>/binaries/` and `<exe_dir>/binaries/` FIRST.
    for base in bundled_base_dirs(app) {
        for name in names {
            let candidate = base.join("binaries").join(name);
            if is_usable_native_binary(&candidate) {
                return Some(clean_path_for_cli(candidate));
            }
        }
    }

    // 2. Fallback to repo/dev/adjacent locations.
    for base in candidate_base_dirs(app) {
        for name in names {
            let in_binaries = base.join("binaries").join(name);
            if is_usable_native_binary(&in_binaries) {
                return Some(clean_path_for_cli(in_binaries));
            }
            let direct = base.join(name);
            if is_usable_native_binary(&direct) {
                return Some(clean_path_for_cli(direct));
            }
            let release = base
                .join("fetcher")
                .join("target")
                .join("release")
                .join(name);
            if is_usable_native_binary(&release) {
                return Some(clean_path_for_cli(release));
            }
            let debug = base.join("fetcher").join("target").join("debug").join(name);
            if is_usable_native_binary(&debug) {
                return Some(clean_path_for_cli(debug));
            }
        }
    }

    // 3. Fallback to PATH.
    for name in names {
        if let Some(found) = find_in_path(name) {
            if is_usable_native_binary(&found) {
                return Some(found);
            }
        }
    }

    None
}

/// Resolves the writable Sweat home directory (`<USERPROFILE>\.sweat` on Windows,
/// `<HOME>/.sweat` on macOS/Linux) unless `SWEAT_HOME` is explicitly set.
fn resolve_native_home_dir_from(
    sweat_home_env: Option<&str>,
    userprofile_env: Option<&str>,
    home_env: Option<&str>,
    is_windows: bool,
) -> Option<PathBuf> {
    if let Some(raw) = sweat_home_env.map(str::trim).filter(|s| !s.is_empty()) {
        return Some(PathBuf::from(raw));
    }
    let primary = if is_windows {
        userprofile_env
    } else {
        home_env
    };
    let fallback = if is_windows {
        home_env
    } else {
        userprofile_env
    };
    let base = primary
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .or_else(|| fallback.map(str::trim).filter(|s| !s.is_empty()))?;
    Some(PathBuf::from(base).join(".sweat"))
}

fn resolve_native_home_dir() -> Option<PathBuf> {
    let sweat_home = env::var("SWEAT_HOME").ok();
    let userprofile = env::var("USERPROFILE").ok();
    let home = env::var("HOME").ok();
    resolve_native_home_dir_from(
        sweat_home.as_deref(),
        userprofile.as_deref(),
        home.as_deref(),
        cfg!(target_os = "windows"),
    )
}

/// Resolves the manifest path (`<home>/global.yaml` by default, or `SWEAT_MANIFEST` when set)
/// so the desktop app never attempts to read/write inside read-only installation folders
/// such as `C:\Program Files\Sweat Hub` or `/Applications/Sweat Hub.app`.
fn resolve_native_manifest_from(
    sweat_manifest_env: Option<&str>,
    home_dir: Option<&Path>,
) -> Option<PathBuf> {
    if let Some(raw) = sweat_manifest_env.map(str::trim).filter(|s| !s.is_empty()) {
        return Some(PathBuf::from(raw));
    }
    home_dir.map(|dir| dir.join("global.yaml"))
}

fn resolve_native_manifest_path(home_dir: Option<&Path>) -> Option<PathBuf> {
    let sweat_manifest = env::var("SWEAT_MANIFEST").ok();
    resolve_native_manifest_from(sweat_manifest.as_deref(), home_dir)
}

/// Resolves the `--home` argument to pass to the WSL sidecar so it shares the Windows user's
/// `.sweat` directory (`/mnt/<drive>/Users/<user>/.sweat`) unless `SWEAT_HOME` is already set.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn resolve_wsl_home_arg(
    sweat_home_env: Option<&str>,
    userprofile_env: Option<&str>,
) -> Option<String> {
    if let Some(raw) = sweat_home_env.map(str::trim).filter(|s| !s.is_empty()) {
        return windows_path_to_wsl(Path::new(raw));
    }
    let profile = userprofile_env.map(str::trim).filter(|s| !s.is_empty())?;
    let wsl_profile = windows_path_to_wsl(Path::new(profile))?;
    Some(format!("{}/.sweat", wsl_profile.trim_end_matches('/')))
}

#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn resolve_wsl_manifest_arg(
    sweat_manifest_env: Option<&str>,
    wsl_home: Option<&str>,
) -> Option<String> {
    if let Some(raw) = sweat_manifest_env.map(str::trim).filter(|s| !s.is_empty()) {
        return windows_path_to_wsl(Path::new(raw));
    }
    let home = wsl_home.map(str::trim).filter(|s| !s.is_empty())?;
    Some(format!("{}/global.yaml", home.trim_end_matches('/')))
}

#[cfg(target_os = "windows")]
fn discover_elf_sweat_for_wsl(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(explicit) = env::var("SWEAT_BIN") {
        let p = clean_path_for_cli(PathBuf::from(explicit));
        if p.is_file() && is_elf_binary(&p) {
            return Some(p);
        }
    }
    for base in candidate_base_dirs(app) {
        let in_binaries = base.join("binaries").join("sweat");
        if in_binaries.is_file() && is_elf_binary(&in_binaries) {
            return Some(clean_path_for_cli(in_binaries));
        }
        let candidate = base.join("sweat");
        if candidate.is_file() && is_elf_binary(&candidate) {
            return Some(clean_path_for_cli(candidate));
        }
    }
    None
}

#[cfg(target_os = "windows")]
fn discover_fetcher_for_wsl(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(explicit) = env::var("SWEAT_FETCHER") {
        let p = clean_path_for_cli(PathBuf::from(explicit));
        if p.is_file() {
            return Some(p);
        }
    }
    for base in bundled_base_dirs(app) {
        let bundled_exe = base.join("binaries").join("sweat-fetcher.exe");
        if bundled_exe.is_file() {
            return Some(clean_path_for_cli(bundled_exe));
        }
        let bundled_elf = base.join("binaries").join("sweat-fetcher");
        if bundled_elf.is_file() && is_elf_binary(&bundled_elf) {
            return Some(clean_path_for_cli(bundled_elf));
        }
    }
    for base in candidate_base_dirs(app) {
        let direct_exe = base.join("sweat-fetcher.exe");
        if direct_exe.is_file() {
            return Some(clean_path_for_cli(direct_exe));
        }
        let release_exe = base
            .join("fetcher")
            .join("target")
            .join("release")
            .join("sweat-fetcher.exe");
        if release_exe.is_file() {
            return Some(clean_path_for_cli(release_exe));
        }
        let debug_exe = base
            .join("fetcher")
            .join("target")
            .join("debug")
            .join("sweat-fetcher.exe");
        if debug_exe.is_file() {
            return Some(clean_path_for_cli(debug_exe));
        }
        let elf_fetcher = base.join("sweat-fetcher");
        if elf_fetcher.is_file() && is_elf_binary(&elf_fetcher) {
            return Some(clean_path_for_cli(elf_fetcher));
        }
    }
    find_in_path("sweat-fetcher.exe")
}

fn spawn_native_sidecar(
    binary: &Path,
    port: u16,
    cfg: &SidecarLaunchConfig,
) -> std::io::Result<Child> {
    let mut cmd = Command::new(binary);
    cmd.args([
        "ui",
        "--host",
        DEFAULT_HOST,
        "--port",
        &port.to_string(),
        "--no-open",
    ]);
    if let Some(dir) = cfg.ui_dir.as_deref() {
        cmd.arg("--ui-dir").arg(path_to_forward_slash_arg(dir));
    }
    if let Some(home) = cfg.home_dir.as_deref() {
        let _ = fs::create_dir_all(home);
        cmd.arg("--home").arg(path_to_forward_slash_arg(home));
        if home.is_dir() {
            cmd.current_dir(home);
        }
    }
    if let Some(manifest) = cfg.manifest_path.as_deref() {
        if let Some(parent) = manifest.parent() {
            if !parent.as_os_str().is_empty() {
                let _ = fs::create_dir_all(parent);
            }
        }
        cmd.arg("--manifest")
            .arg(path_to_forward_slash_arg(manifest));
    }
    if let Some(fetcher) = cfg.fetcher.as_deref() {
        cmd.arg("--fetcher").arg(path_to_forward_slash_arg(fetcher));
    }
    if let Some(bin_dir) = binary.parent() {
        if !bin_dir.as_os_str().is_empty() {
            cmd.env("SWEAT_INSTALL_DIR", path_to_forward_slash_arg(bin_dir));
        }
    }

    cmd.stdin(Stdio::null());
    if cfg!(debug_assertions) {
        cmd.stdout(Stdio::null()).stderr(Stdio::inherit());
    } else {
        cmd.stdout(Stdio::null()).stderr(Stdio::null());
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    cmd.spawn()
}

#[cfg(target_os = "windows")]
fn spawn_wsl_sidecar(app: &AppHandle, port: u16, cfg: &SidecarLaunchConfig) -> Option<Child> {
    use std::os::windows::process::CommandExt;

    let explicit_wsl = env::var("SWEAT_USE_WSL")
        .ok()
        .and_then(|v| parse_bool_env(&v));
    if explicit_wsl == Some(false) {
        return None;
    }

    let distro = env::var("SWEAT_WSL_DISTRO")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let wsl_bin = if let Some(elf_path) = discover_elf_sweat_for_wsl(app) {
        windows_path_to_wsl(&elf_path)?
    } else if explicit_wsl == Some(true) || distro.is_some() {
        "sweat".to_string()
    } else {
        return None;
    };

    let mut cmd = Command::new("wsl.exe");
    if let Some(ref d) = distro {
        cmd.args(["-d", d]);
    }
    cmd.args([
        "--",
        &wsl_bin,
        "ui",
        "--host",
        DEFAULT_HOST,
        "--port",
        &port.to_string(),
        "--no-open",
    ]);
    if let Some(wsl_ui) = cfg.ui_dir.as_deref().and_then(windows_path_to_wsl) {
        cmd.args(["--ui-dir", &wsl_ui]);
    }
    if let Some(home) = cfg.home_dir.as_deref() {
        let _ = fs::create_dir_all(home);
        if home.is_dir() {
            cmd.current_dir(home);
        }
    }
    let sweat_home_env = env::var("SWEAT_HOME").ok();
    let userprofile_env = env::var("USERPROFILE").ok();
    let wsl_home = resolve_wsl_home_arg(sweat_home_env.as_deref(), userprofile_env.as_deref());
    if let Some(ref home_arg) = wsl_home {
        cmd.args(["--home", home_arg]);
    }
    let sweat_manifest_env = env::var("SWEAT_MANIFEST").ok();
    if let Some(wsl_manifest) =
        resolve_wsl_manifest_arg(sweat_manifest_env.as_deref(), wsl_home.as_deref())
    {
        cmd.args(["--manifest", &wsl_manifest]);
    }
    if let Some(wsl_fetcher) =
        discover_fetcher_for_wsl(app).and_then(|p| windows_path_to_wsl(&p))
    {
        cmd.args(["--fetcher", &wsl_fetcher]);
    }
    if let Some(wsl_bin) = windows_path_to_wsl(Path::new(&wsl_bin)) {
        if let Some(dir) = wsl_bin.rsplit_once('/').map(|(d, _)| d.to_string()) {
            if !dir.is_empty() {
                cmd.env("SWEAT_INSTALL_DIR", dir);
            }
        }
    }

    cmd.stdin(Stdio::null());
    if cfg!(debug_assertions) {
        cmd.stdout(Stdio::null()).stderr(Stdio::inherit());
    } else {
        cmd.stdout(Stdio::null()).stderr(Stdio::null());
    }
    cmd.creation_flags(CREATE_NO_WINDOW);

    cmd.spawn().ok()
}

fn spawn_sidecar(app: &AppHandle, port: u16) -> Option<Child> {
    let home_dir = resolve_native_home_dir();
    let manifest_path = resolve_native_manifest_path(home_dir.as_deref());
    let cfg = SidecarLaunchConfig {
        ui_dir: discover_ui_dir(app),
        fetcher: discover_fetcher(app),
        home_dir,
        manifest_path,
    };

    #[cfg(target_os = "windows")]
    {
        let force_wsl = env::var("SWEAT_USE_WSL")
            .ok()
            .and_then(|v| parse_bool_env(&v))
            == Some(true);
        if force_wsl {
            if let Some(child) = spawn_wsl_sidecar(app, port, &cfg) {
                return Some(child);
            }
        }
    }

    if let Some(binary) = discover_native_sweat(app) {
        if let Ok(child) = spawn_native_sidecar(&binary, port, &cfg) {
            return Some(child);
        }
    }

    #[cfg(target_os = "windows")]
    {
        if let Some(child) = spawn_wsl_sidecar(app, port, &cfg) {
            return Some(child);
        }
    }

    None
}

fn reveal_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn navigate_main_to_sidecar(app: &AppHandle, port: u16) {
    let target = sidecar_url(port);
    let Ok(url) = Url::parse(&target) else {
        return;
    };
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.navigate(url);
    }
}

fn setup_tray(app: &tauri::App) -> tauri::Result<()> {
    let open_item = MenuItem::with_id(app, "open", "Open Sweat Hub", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open_item, &quit_item])?;

    let mut builder = TrayIconBuilder::with_id("sweat-hub-tray")
        .tooltip("Sweat Hub")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app_handle, event| match event.id().as_ref() {
            "open" => reveal_main_window(app_handle),
            "quit" => {
                shutdown_sidecar(app_handle);
                app_handle.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                reveal_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    let _tray = builder.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .manage(SidecarState::default())
        .setup(|app| {
            setup_tray(app)?;

            let port_resolution = resolve_port();
            let port = port_resolution.port();
            let handle = app.handle().clone();

            if port_resolution.allow_attach_existing() && is_sidecar_healthy(port) {
                navigate_main_to_sidecar(&handle, port);
            } else {
                if let Some(child) = spawn_sidecar(&handle, port) {
                    app.state::<SidecarState>().set_child(child);
                }

                std::thread::spawn(move || {
                    for _ in 0..HEALTH_POLL_ATTEMPTS {
                        if is_sidecar_healthy(port) {
                            navigate_main_to_sidecar(&handle, port);
                            return;
                        }
                        if let Some(state) = handle.try_state::<SidecarState>() {
                            if state.has_exited() {
                                return;
                            }
                        }
                        std::thread::sleep(HEALTH_POLL_INTERVAL);
                    }
                });
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "main" && matches!(event, WindowEvent::Destroyed) {
                shutdown_sidecar(window.app_handle());
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building Sweat Hub desktop application");

    app.run(|app_handle, event| {
        if matches!(event, RunEvent::ExitRequested { .. } | RunEvent::Exit) {
            shutdown_sidecar(app_handle);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_valid_and_invalid_ports() {
        assert_eq!(parse_port("3333"), Some(3333));
        assert_eq!(parse_port(" 4000 "), Some(4000));
        assert_eq!(parse_port("0"), None);
        assert_eq!(parse_port("99999"), None);
        assert_eq!(parse_port("abc"), None);
    }

    #[test]
    fn allocates_ephemeral_port_unless_explicitly_overridden() {
        let explicit = resolve_port_from_env(Some("4123"));
        assert_eq!(explicit, PortResolution::Explicit(4123));
        assert!(explicit.allow_attach_existing());

        let ephemeral = resolve_port_from_env(None);
        assert!(matches!(ephemeral, PortResolution::Ephemeral(p) if p > 0));
        assert!(!ephemeral.allow_attach_existing());

        let invalid_falls_back_to_ephemeral = resolve_port_from_env(Some("not-a-port"));
        assert!(matches!(
            invalid_falls_back_to_ephemeral,
            PortResolution::Ephemeral(p) if p > 0
        ));
        assert!(!invalid_falls_back_to_ephemeral.allow_attach_existing());
    }

    #[test]
    fn formats_sidecar_url() {
        assert_eq!(sidecar_url(3333), "http://127.0.0.1:3333");
        assert_eq!(sidecar_url(4123), "http://127.0.0.1:4123");
    }

    #[test]
    fn detects_http_200_status_line() {
        assert!(is_http_200_status(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n"
        ));
        assert!(is_http_200_status("HTTP/1.0 200 OK\r\n"));
        assert!(!is_http_200_status(
            "HTTP/1.1 500 Internal Server Error\r\n"
        ));
        assert!(!is_http_200_status(""));
    }

    #[test]
    fn parses_bool_env_flags() {
        assert_eq!(parse_bool_env("1"), Some(true));
        assert_eq!(parse_bool_env("true"), Some(true));
        assert_eq!(parse_bool_env("YES"), Some(true));
        assert_eq!(parse_bool_env("0"), Some(false));
        assert_eq!(parse_bool_env("false"), Some(false));
        assert_eq!(parse_bool_env("maybe"), None);
    }

    #[test]
    fn strips_windows_verbatim_prefixes() {
        assert_eq!(
            strip_verbatim_prefix_str(r"\\?\C:\Program Files\Sweat Hub\binaries\sweat.exe"),
            r"C:\Program Files\Sweat Hub\binaries\sweat.exe"
        );
        assert_eq!(
            strip_verbatim_prefix_str(r"\\?\UNC\server\share\sweat.exe"),
            r"\\server\share\sweat.exe"
        );
        assert_eq!(
            strip_verbatim_prefix_str(r"C:\Users\mateu\.sweat"),
            r"C:\Users\mateu\.sweat"
        );
    }

    #[test]
    fn normalizes_cli_path_args_to_forward_slashes() {
        assert_eq!(
            path_to_forward_slash_arg(Path::new(r"C:\Users\mateu\.sweat")),
            "C:/Users/mateu/.sweat"
        );
        assert_eq!(
            path_to_forward_slash_arg(Path::new(r"C:\Users\mateu\.sweat\global.yaml")),
            "C:/Users/mateu/.sweat/global.yaml"
        );
        assert_eq!(
            path_to_forward_slash_arg(Path::new(
                r"\\?\C:\Program Files\Sweat Hub\binaries\sweat-fetcher.exe"
            )),
            "C:/Program Files/Sweat Hub/binaries/sweat-fetcher.exe"
        );
        assert_eq!(
            path_to_forward_slash_arg(Path::new("/home/alice/.sweat/global.yaml")),
            "/home/alice/.sweat/global.yaml"
        );
    }

    #[test]
    fn resolves_native_home_and_manifest_paths() {
        let win_home = resolve_native_home_dir_from(
            None,
            Some(r"C:\Users\mateu"),
            Some("/c/Users/mateu"),
            true,
        );
        assert_eq!(win_home, Some(PathBuf::from(r"C:\Users\mateu").join(".sweat")));

        let custom_home = resolve_native_home_dir_from(
            Some(r"D:\custom\.sweat"),
            Some(r"C:\Users\mateu"),
            None,
            true,
        );
        assert_eq!(custom_home, Some(PathBuf::from(r"D:\custom\.sweat")));

        let unix_home = resolve_native_home_dir_from(None, None, Some("/home/alice"), false);
        assert_eq!(unix_home, Some(PathBuf::from("/home/alice").join(".sweat")));

        let default_manifest = resolve_native_manifest_from(None, win_home.as_deref());
        assert_eq!(
            default_manifest,
            Some(PathBuf::from(r"C:\Users\mateu").join(".sweat").join("global.yaml"))
        );

        let override_manifest =
            resolve_native_manifest_from(Some(r"D:\proj\sweat.yaml"), win_home.as_deref());
        assert_eq!(override_manifest, Some(PathBuf::from(r"D:\proj\sweat.yaml")));
    }

    #[test]
    fn converts_windows_paths_to_wsl() {
        assert_eq!(
            windows_path_to_wsl(Path::new(r"C:\Users\mateu\Sweat\sweat")),
            Some("/mnt/c/Users/mateu/Sweat/sweat".to_string())
        );
        assert_eq!(
            windows_path_to_wsl(Path::new(r"\\?\D:\Repos\Sweat\ui")),
            Some("/mnt/d/Repos/Sweat/ui".to_string())
        );
        assert_eq!(
            windows_path_to_wsl(Path::new("/usr/local/bin/sweat")),
            Some("/usr/local/bin/sweat".to_string())
        );
    }

    #[test]
    fn resolves_wsl_home_and_manifest_from_userprofile_unless_overridden() {
        assert_eq!(
            resolve_wsl_home_arg(None, Some(r"C:\Users\mateu")),
            Some("/mnt/c/Users/mateu/.sweat".to_string())
        );
        assert_eq!(
            resolve_wsl_home_arg(Some(""), Some(r"C:\Users\mateu\")),
            Some("/mnt/c/Users/mateu/.sweat".to_string())
        );
        assert_eq!(
            resolve_wsl_home_arg(Some(r"D:\custom\.sweat"), Some(r"C:\Users\mateu")),
            Some("/mnt/d/custom/.sweat".to_string())
        );
        assert_eq!(
            resolve_wsl_home_arg(Some("/home/mateu/.sweat-alt"), Some(r"C:\Users\mateu")),
            Some("/home/mateu/.sweat-alt".to_string())
        );
        assert_eq!(resolve_wsl_home_arg(None, None), None);

        assert_eq!(
            resolve_wsl_manifest_arg(None, Some("/mnt/c/Users/mateu/.sweat")),
            Some("/mnt/c/Users/mateu/.sweat/global.yaml".to_string())
        );
        assert_eq!(
            resolve_wsl_manifest_arg(Some(r"D:\proj\sweat.yaml"), Some("/mnt/c/Users/mateu/.sweat")),
            Some("/mnt/d/proj/sweat.yaml".to_string())
        );
    }
}
