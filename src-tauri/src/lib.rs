use std::env;
use std::fs::File;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, RunEvent, Url, WindowEvent};

const DEFAULT_HOST: &str = "127.0.0.1";
const DEFAULT_PORT: u16 = 3333;
const HEALTH_POLL_ATTEMPTS: usize = 50;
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

fn terminate_child(child: &mut Child) {
    let _ = child.kill();
    let _ = child.wait();
}

fn shutdown_sidecar(app: &AppHandle) {
    if let Some(state) = app.try_state::<SidecarState>() {
        state.terminate();
    }
}

fn resolve_port() -> u16 {
    env::var("SWEAT_PORT")
        .ok()
        .and_then(|raw| parse_port(&raw))
        .unwrap_or(DEFAULT_PORT)
}

fn parse_port(raw: &str) -> Option<u16> {
    let port = raw.trim().parse::<u16>().ok()?;
    if port == 0 {
        None
    } else {
        Some(port)
    }
}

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

/// Converts a Windows path such as `C:\Users\me\Sweat\sweat` to `/mnt/c/Users/me/Sweat/sweat`.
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

fn candidate_base_dirs(app: &AppHandle) -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    if let Ok(exe_path) = env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            dirs.push(exe_dir.to_path_buf());
            if let Some(parent) = exe_dir.parent() {
                dirs.push(parent.to_path_buf());
                if let Some(grandparent) = parent.parent() {
                    dirs.push(grandparent.to_path_buf());
                    if let Some(repo_root) = grandparent.parent() {
                        dirs.push(repo_root.to_path_buf());
                    }
                }
            }
        }
    }
    if let Ok(resource_dir) = app.path().resource_dir() {
        dirs.push(resource_dir);
    }
    if let Ok(cwd) = env::current_dir() {
        dirs.push(cwd.clone());
        if let Some(parent) = cwd.parent() {
            dirs.push(parent.to_path_buf());
        }
    }
    dirs
}

fn discover_ui_dir(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(explicit) = env::var("SWEAT_UI_DIR") {
        let p = PathBuf::from(explicit);
        if p.join("index.html").is_file() {
            return Some(p);
        }
    }

    for base in candidate_base_dirs(app) {
        let ui = base.join("ui");
        if ui.join("index.html").is_file() {
            return Some(ui);
        }
    }
    None
}

fn find_in_path(binary_name: &str) -> Option<PathBuf> {
    let path_var = env::var_os("PATH")?;
    for dir in env::split_paths(&path_var) {
        let candidate = dir.join(binary_name);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    None
}

fn discover_native_sweat(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(explicit) = env::var("SWEAT_BIN") {
        let p = PathBuf::from(explicit);
        if p.is_file() && !(cfg!(target_os = "windows") && is_elf_binary(&p)) {
            return Some(p);
        }
    }

    let names: &[&str] = if cfg!(target_os = "windows") {
        &["sweat.exe"]
    } else {
        &["sweat"]
    };

    for base in candidate_base_dirs(app) {
        for name in names {
            let candidate = base.join(name);
            if candidate.is_file() && !(cfg!(target_os = "windows") && is_elf_binary(&candidate)) {
                return Some(candidate);
            }
        }
    }

    for name in names {
        if let Some(found) = find_in_path(name) {
            if !(cfg!(target_os = "windows") && is_elf_binary(&found)) {
                return Some(found);
            }
        }
    }

    None
}

/// Resolves the `--home` argument to pass to the WSL sidecar so it shares the Windows user's
/// `.sweat` directory (`/mnt/<drive>/Users/<user>/.sweat`) unless `SWEAT_HOME` is already set.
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

#[cfg(target_os = "windows")]
fn discover_elf_sweat_for_wsl(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(explicit) = env::var("SWEAT_BIN") {
        let p = PathBuf::from(explicit);
        if p.is_file() && is_elf_binary(&p) {
            return Some(p);
        }
    }
    for base in candidate_base_dirs(app) {
        let candidate = base.join("sweat");
        if candidate.is_file() && is_elf_binary(&candidate) {
            return Some(candidate);
        }
    }
    None
}

#[cfg(target_os = "windows")]
fn discover_fetcher_for_wsl(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(explicit) = env::var("SWEAT_FETCHER") {
        let p = PathBuf::from(explicit);
        if p.is_file() {
            return Some(p);
        }
    }
    for base in candidate_base_dirs(app) {
        let direct_exe = base.join("sweat-fetcher.exe");
        if direct_exe.is_file() {
            return Some(direct_exe);
        }
        let release_exe = base
            .join("fetcher")
            .join("target")
            .join("release")
            .join("sweat-fetcher.exe");
        if release_exe.is_file() {
            return Some(release_exe);
        }
        let debug_exe = base
            .join("fetcher")
            .join("target")
            .join("debug")
            .join("sweat-fetcher.exe");
        if debug_exe.is_file() {
            return Some(debug_exe);
        }
        let elf_fetcher = base.join("sweat-fetcher");
        if elf_fetcher.is_file() && is_elf_binary(&elf_fetcher) {
            return Some(elf_fetcher);
        }
    }
    find_in_path("sweat-fetcher.exe")
}

fn spawn_native_sidecar(binary: &Path, port: u16, ui_dir: Option<&Path>) -> std::io::Result<Child> {
    let mut cmd = Command::new(binary);
    cmd.args([
        "ui",
        "--host",
        DEFAULT_HOST,
        "--port",
        &port.to_string(),
        "--no-open",
    ]);
    if let Some(dir) = ui_dir {
        cmd.arg("--ui-dir").arg(dir);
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
fn spawn_wsl_sidecar(app: &AppHandle, port: u16, ui_dir: Option<&Path>) -> Option<Child> {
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
    if let Some(wsl_ui) = ui_dir.and_then(windows_path_to_wsl) {
        cmd.args(["--ui-dir", &wsl_ui]);
    }
    let sweat_home_env = env::var("SWEAT_HOME").ok();
    let userprofile_env = env::var("USERPROFILE").ok();
    if let Some(wsl_home) =
        resolve_wsl_home_arg(sweat_home_env.as_deref(), userprofile_env.as_deref())
    {
        cmd.args(["--home", &wsl_home]);
    }
    if let Some(wsl_fetcher) =
        discover_fetcher_for_wsl(app).and_then(|p| windows_path_to_wsl(&p))
    {
        cmd.args(["--fetcher", &wsl_fetcher]);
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
    let ui_dir = discover_ui_dir(app);

    #[cfg(target_os = "windows")]
    {
        let force_wsl = env::var("SWEAT_USE_WSL")
            .ok()
            .and_then(|v| parse_bool_env(&v))
            == Some(true);
        if force_wsl {
            if let Some(child) = spawn_wsl_sidecar(app, port, ui_dir.as_deref()) {
                return Some(child);
            }
        }
    }

    if let Some(binary) = discover_native_sweat(app) {
        if let Ok(child) = spawn_native_sidecar(&binary, port, ui_dir.as_deref()) {
            return Some(child);
        }
    }

    #[cfg(target_os = "windows")]
    {
        if let Some(child) = spawn_wsl_sidecar(app, port, ui_dir.as_deref()) {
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

            let port = resolve_port();
            let handle = app.handle().clone();

            if is_sidecar_healthy(port) {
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
    fn formats_sidecar_url() {
        assert_eq!(sidecar_url(3333), "http://127.0.0.1:3333");
        assert_eq!(sidecar_url(4123), "http://127.0.0.1:4123");
    }

    #[test]
    fn detects_http_200_status_line() {
        assert!(is_http_200_status("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n"));
        assert!(is_http_200_status("HTTP/1.0 200 OK\r\n"));
        assert!(!is_http_200_status("HTTP/1.1 500 Internal Server Error\r\n"));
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
    fn resolves_wsl_home_from_userprofile_unless_sweat_home_is_set() {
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
    }
}
