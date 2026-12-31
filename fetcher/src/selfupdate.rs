use std::fs;
use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};

use flate2::read::GzDecoder;
use serde_json::Value;
use tar::Archive;

use crate::archive::validate_dest_filename;
use crate::client::{FetcherClient, resolve_local_path};
use crate::detect::sha256_bytes;
use crate::protocol::{
    non_empty, FetcherError, ReleaseCheckData, ReleaseCheckRequest, SelfUpdateData,
    SelfUpdateRequest,
};

pub const DEFAULT_OWNER: &str = "shorastes";
pub const DEFAULT_REPO: &str = "sweat";
const MAX_ARCHIVE_BYTES: usize = 256 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES: usize = 20_000;

/// Binaries replaced by a self-update when present in the release archive.
const BINARY_NAMES: &[&str] = &[
    "sweat",
    "sweat.exe",
    "sweat-hub",
    "sweat-hub.exe",
    "sweat-harness",
    "sweat-harness.exe",
    "sweat-fetcher",
    "sweat-fetcher.exe",
];

/// Parses a semver-ish tag ("v0.2.0" / "0.2.0") into a comparable tuple.
pub fn parse_version(raw: &str) -> (u64, u64, u64) {
    let clean = raw
        .trim()
        .trim_start_matches('v')
        .split('-')
        .next()
        .unwrap_or("");
    let mut parts = clean.split('.').map(|p| p.trim().parse::<u64>().unwrap_or(0));
    (
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
    )
}

/// True when `latest` is strictly newer than `current`.
pub fn is_newer(latest: &str, current: &str) -> bool {
    parse_version(latest) > parse_version(current)
}

/// Returns the release asset name for this OS/arch and tag, or an empty string if unsupported.
pub fn platform_asset(tag: &str) -> String {
    #[cfg(all(target_os = "windows", target_arch = "x86_64"))]
    {
        format!("sweat-{tag}-windows-x86_64.zip")
    }
    #[cfg(all(target_os = "linux", target_arch = "x86_64"))]
    {
        format!("sweat-{tag}-linux-x86_64.tar.gz")
    }
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    {
        format!("sweat-{tag}-macos-arm64.tar.gz")
    }
    #[cfg(not(any(
        all(target_os = "windows", target_arch = "x86_64"),
        all(target_os = "linux", target_arch = "x86_64"),
        all(target_os = "macos", target_arch = "aarch64")
    )))]
    {
        String::new()
    }
}

fn normalize_asset_name(name: &str) -> String {
    name.trim()
        .trim_start_matches('*')
        .replace(' ', ".")
        .to_ascii_lowercase()
}

/// Finds the expected hex digest for `name` inside a `SHA256SUMS.txt` body.
/// Handles filenames with spaces as well as GitHub Releases' space-to-dot renaming.
pub fn digest_for(sums_text: &str, name: &str) -> Option<String> {
    let want = normalize_asset_name(name);
    for line in sums_text.lines() {
        let trimmed = line.trim();
        let Some((hash, rest)) = trimmed.split_once(char::is_whitespace) else {
            continue;
        };
        let file = rest.trim().trim_start_matches('*');
        if normalize_asset_name(file) == want && hash.len() == 64 {
            return Some(hash.to_ascii_lowercase());
        }
    }
    None
}

fn extract_archive(archive_name: &str, bytes: &[u8], dest: &Path) -> Result<usize, FetcherError> {
    if bytes.len() > MAX_ARCHIVE_BYTES {
        return Err(FetcherError::ExtractError(
            "update archive exceeds size limit".to_string(),
        ));
    }
    if archive_name.ends_with(".zip") {
        extract_zip(bytes, dest)
    } else {
        extract_tar_gz(bytes, dest)
    }
}

fn extract_tar_gz(bytes: &[u8], dest: &Path) -> Result<usize, FetcherError> {
    fs::create_dir_all(dest)?;
    let decoder = GzDecoder::new(Cursor::new(bytes));
    let mut archive = Archive::new(decoder);
    let entries = archive
        .entries()
        .map_err(|e| FetcherError::ExtractError(format!("failed to read tar archive: {e}")))?;
    let mut count = 0usize;
    for entry_res in entries {
        let entry = entry_res
            .map_err(|e| FetcherError::ExtractError(format!("corrupt tar entry: {e}")))?;
        let entry_type = entry.header().entry_type();
        if !entry_type.is_file() && !entry_type.is_dir() {
            continue;
        }
        let raw_path = entry
            .path()
            .map_err(|e| FetcherError::ExtractError(format!("invalid tar path: {e}")))?
            .to_string_lossy()
            .replace('\\', "/");
        let Some(rel) = strip_wrapper_dir(&raw_path) else { continue };
        let Some(target) = safe_join(dest, &rel) else {
            return Err(FetcherError::ExtractError(format!(
                "unsafe path in update archive: {raw_path}"
            )));
        };
        if entry_type.is_dir() {
            fs::create_dir_all(&target)?;
            continue;
        }
        count += 1;
        if count > MAX_ARCHIVE_ENTRIES {
            return Err(FetcherError::ExtractError(
                "update archive has too many entries".to_string(),
            ));
        }
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent)?;
        }
        let mut content = Vec::new();
        entry
            .take(MAX_ARCHIVE_BYTES as u64)
            .read_to_end(&mut content)
            .map_err(|e| FetcherError::ExtractError(format!("failed reading tar entry: {e}")))?;
        fs::write(&target, &content)?;
    }
    Ok(count)
}

fn extract_zip(bytes: &[u8], dest: &Path) -> Result<usize, FetcherError> {
    fs::create_dir_all(dest)?;
    let reader = Cursor::new(bytes);
    let mut zip = zip::ZipArchive::new(reader)
        .map_err(|e| FetcherError::ExtractError(format!("invalid zip archive: {e}")))?;
    let mut count = 0usize;
    for idx in 0..zip.len() {
        if idx >= MAX_ARCHIVE_ENTRIES {
            return Err(FetcherError::ExtractError(
                "update archive has too many entries".to_string(),
            ));
        }
        let mut file = zip
            .by_index(idx)
            .map_err(|e| FetcherError::ExtractError(format!("corrupt zip entry: {e}")))?;
        let raw_name = file.name().replace('\\', "/");
        let is_dir = file.is_dir();
        let Some(rel) = strip_wrapper_dir(&raw_name) else { continue };
        let Some(target) = safe_join(dest, &rel) else {
            return Err(FetcherError::ExtractError(format!(
                "unsafe path in update archive: {raw_name}"
            )));
        };
        if is_dir {
            fs::create_dir_all(&target)?;
            continue;
        }
        count += 1;
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent)?;
        }
        let mut content = Vec::new();
        file.by_ref()
            .take(MAX_ARCHIVE_BYTES as u64)
            .read_to_end(&mut content)
            .map_err(|e| FetcherError::ExtractError(format!("failed reading zip entry: {e}")))?;
        fs::write(&target, &content)?;
    }
    Ok(count)
}

/// Known top-level entries of a Sweat release archive; anything else at the root is treated as a
/// wrapper folder (`sweat-v0.1.4-windows-x86_64/...`) and stripped.
const ROOT_ENTRIES: &[&str] = &[
    "ui",
    "sweat",
    "sweat.exe",
    "sweat-hub",
    "sweat-hub.exe",
    "sweat-harness",
    "sweat-harness.exe",
    "sweat-fetcher",
    "sweat-fetcher.exe",
    "LICENSE",
    "README.md",
];

/// Returns the relative path inside the install dir for an archive entry.
fn strip_wrapper_dir(raw: &str) -> Option<String> {
    let trimmed = raw.trim().trim_start_matches("./").trim_matches('/');
    if trimmed.is_empty() {
        return None;
    }
    let parts: Vec<&str> = trimmed.split('/').filter(|p| !p.is_empty()).collect();
    if parts.is_empty() {
        return None;
    }
    let first = parts[0];
    let is_wrapper = parts.len() > 1 && !ROOT_ENTRIES.contains(&first);
    let start = if is_wrapper { 1 } else { 0 };
    let rel = parts[start..].join("/");
    if rel.is_empty() {
        None
    } else {
        Some(rel)
    }
}

fn safe_join(dest: &Path, rel: &str) -> Option<PathBuf> {
    let mut out = dest.to_path_buf();
    for seg in rel.split('/') {
        if seg.is_empty() || seg == "." || seg == ".." || validate_dest_filename(seg).is_err() {
            return None;
        }
        out.push(seg);
    }
    Some(out)
}

/// Moves the running binary aside (Windows locks running executables) and writes the new one.
fn replace_binary(new_bytes: &[u8], target: &Path, seq: usize) -> Result<(), FetcherError> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)?;
    }
    let file_name = target
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("sweat");
    let backup = target.with_file_name(format!("{file_name}.old.{seq}"));
    if backup.exists() {
        let _ = fs::remove_file(&backup);
    }
    if target.exists() {
        // Rename can fail on Windows only if something else holds the file; fall back to a
        // direct overwrite attempt so a non-running install still updates.
        if fs::rename(target, &backup).is_err() {
            fs::write(target, new_bytes).map_err(|e| {
                FetcherError::IoError(format!(
                    "failed to replace '{}': {e} (close running Sweat processes and retry)",
                    target.display()
                ))
            })?;
            set_executable(target);
            return Ok(());
        }
    }
    if let Err(e) = fs::write(target, new_bytes) {
        let _ = fs::rename(&backup, target);
        return Err(FetcherError::IoError(format!(
            "failed to write '{}': {e}",
            target.display()
        )));
    }
    set_executable(target);
    let _ = fs::remove_file(&backup);
    Ok(())
}

#[cfg(unix)]
fn set_executable(path: &Path) {
    use std::os::unix::fs::PermissionsExt;
    if let Ok(meta) = fs::metadata(path) {
        let mut perm = meta.permissions();
        perm.set_mode(0o755);
        let _ = fs::set_permissions(path, perm);
    }
}

#[cfg(not(unix))]
fn set_executable(_path: &Path) {}

/// Copies a directory tree (`ui/`) replacing files that already exist.
fn copy_dir_replace(src: &Path, dest: &Path) -> Result<usize, FetcherError> {
    let mut written = 0usize;
    let entries = fs::read_dir(src)?;
    for entry_res in entries {
        let entry = entry_res?;
        let from = entry.path();
        let to = dest.join(entry.file_name());
        if from.is_dir() {
            fs::create_dir_all(&to)?;
            written += copy_dir_replace(&from, &to)?;
        } else if from.is_file() {
            if let Some(parent) = to.parent() {
                fs::create_dir_all(parent)?;
            }
            fs::write(&to, fs::read(&from)?)?;
            written += 1;
        }
    }
    Ok(written)
}

fn releases_url(owner: &str, repo: &str) -> String {
    format!("https://api.github.com/repos/{owner}/{repo}/releases/latest")
}

/// Extracts the asset entry `{url, size, digest}` from a GitHub release JSON.
fn find_asset(json: &Value, name: &str) -> (String, u64, String) {
    if let Some(assets) = json["assets"].as_array() {
        for asset in assets {
            if asset["name"].as_str() == Some(name) {
                let url = asset["browser_download_url"]
                    .as_str()
                    .unwrap_or("")
                    .to_string();
                let size = asset["size"].as_u64().unwrap_or(0);
                let digest = asset["digest"].as_str().unwrap_or("").to_string();
                return (url, size, digest);
            }
        }
    }
    (String::new(), 0, String::new())
}

/// Normalizes a GitHub asset digest ("sha256:<hex>" or bare hex) into a lowercase hex digest.
fn normalize_digest(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    let hex_part = trimmed.strip_prefix("sha256:").unwrap_or(trimmed);
    if hex_part.len() == 64 && hex_part.chars().all(|c| c.is_ascii_hexdigit()) {
        Some(hex_part.to_ascii_lowercase())
    } else {
        None
    }
}

fn clean_ident<'a>(value: &'a Option<String>, fallback: &'a str) -> &'a str {
    non_empty(value).unwrap_or(fallback)
}

async fn fetch_latest_release(
    client: &FetcherClient,
    owner: &str,
    repo: &str,
) -> Result<Value, FetcherError> {
    let url = releases_url(owner, repo);
    let resp = client.http_get(&url, Some("application/vnd.github+json")).await?;
    if !resp.status().is_success() {
        return Err(client.map_error_status(&url, resp).await);
    }
    let body = resp
        .text()
        .await
        .map_err(|e| FetcherError::NetworkError(format!("failed reading GitHub release JSON: {e}")))?;
    serde_json::from_str::<Value>(&body)
        .map_err(|e| FetcherError::NetworkError(format!("invalid GitHub release JSON: {e}")))
}

pub async fn release_check(
    client: &FetcherClient,
    req: &ReleaseCheckRequest,
    current_version: &str,
) -> Result<ReleaseCheckData, FetcherError> {
    let owner = clean_ident(&req.owner, DEFAULT_OWNER);
    let repo = clean_ident(&req.repo, DEFAULT_REPO);
    let json = fetch_latest_release(client, owner, repo).await?;
    let tag = json["tag_name"].as_str().unwrap_or("").trim().to_string();
    if tag.is_empty() {
        return Err(FetcherError::ExtractError(
            "latest GitHub release has no tag_name".to_string(),
        ));
    }
    let asset_name = platform_asset(&tag);
    let (asset_url, size, _digest) = find_asset(&json, &asset_name);
    let available = is_newer(&tag, current_version) && !asset_url.is_empty();
    let notes: String = json["body"]
        .as_str()
        .unwrap_or("")
        .chars()
        .take(4000)
        .collect();
    Ok(ReleaseCheckData {
        current_version: current_version.trim().trim_start_matches('v').to_string(),
        latest_version: tag,
        available,
        release_url: json["html_url"].as_str().unwrap_or("").to_string(),
        notes,
        asset_name,
        asset_url,
        size,
    })
}

pub async fn self_update(
    client: &FetcherClient,
    req: &SelfUpdateRequest,
) -> Result<SelfUpdateData, FetcherError> {
    let owner = clean_ident(&req.owner, DEFAULT_OWNER);
    let repo = clean_ident(&req.repo, DEFAULT_REPO);
    let install_dir = resolve_local_path(req.install_dir.trim());
    if !install_dir.is_dir() {
        return Err(FetcherError::IoError(format!(
            "install directory '{}' does not exist",
            install_dir.display()
        )));
    }
    let current = req
        .current_version
        .clone()
        .unwrap_or_default()
        .trim()
        .trim_start_matches('v')
        .to_string();

    let json = fetch_latest_release(client, owner, repo).await?;
    let tag = json["tag_name"].as_str().unwrap_or("").trim().to_string();
    if tag.is_empty() {
        return Err(FetcherError::ExtractError(
            "latest GitHub release has no tag_name".to_string(),
        ));
    }
    if !current.is_empty() && !is_newer(&tag, &current) {
        return Err(FetcherError::InvalidRequest(format!(
            "already up to date (current {current}, latest {tag})"
        )));
    }
    let asset_name = platform_asset(&tag);
    if asset_name.is_empty() {
        return Err(FetcherError::ExtractError(
            "no update asset for this platform".to_string(),
        ));
    }
    let (asset_url, _asset_size, asset_digest) = find_asset(&json, &asset_name);
    if asset_url.is_empty() {
        return Err(FetcherError::NotFound {
            message: format!("release {tag} does not include asset '{asset_name}'"),
            http_status: Some(404),
        });
    }

    let asset_resp = client.http_get(&asset_url, None).await?;
    if !asset_resp.status().is_success() {
        return Err(client.map_error_status(&asset_url, asset_resp).await);
    }
    let asset_bytes = asset_resp
        .bytes()
        .await
        .map_err(|e| FetcherError::NetworkError(format!("failed downloading update asset: {e}")))?;
    if asset_bytes.len() > MAX_ARCHIVE_BYTES {
        return Err(FetcherError::ExtractError(
            "update asset exceeds size limit".to_string(),
        ));
    }

    // Verify SHA-256 before touching anything on disk: prefer the digest GitHub publishes per
    // asset (covers every platform), falling back to the release's SHA256SUMS.txt.
    let actual = sha256_bytes(&asset_bytes);
    let mut expected: Option<String> = normalize_digest(&asset_digest);
    if expected.is_none() {
        let sums_url = match asset_url.rfind('/') {
            Some(idx) => format!("{}/SHA256SUMS.txt", &asset_url[..idx]),
            None => String::new(),
        };
        if let Ok(sums_resp) = client.http_get(&sums_url, None).await {
            if sums_resp.status().is_success() {
                if let Ok(sums_text) = sums_resp.text().await {
                    expected = digest_for(&sums_text, &asset_name);
                }
            }
        }
    }
    let Some(expected) = expected else {
        return Err(FetcherError::ExtractError(format!(
            "no published SHA-256 digest found for '{asset_name}' (release digest and SHA256SUMS.txt are both missing it)"
        )));
    };
    if actual != expected {
        return Err(FetcherError::ExtractError(format!(
            "SHA-256 mismatch for '{asset_name}': expected {expected}, got {actual}"
        )));
    }

    let staging = std::env::temp_dir().join(format!(
        "sweat-self-update-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0)
    ));
    let _ = fs::remove_dir_all(&staging);
    let extract_res = extract_archive(&asset_name, &asset_bytes, &staging);
    match extract_res {
        Ok(n) => n,
        Err(e) => {
            let _ = fs::remove_dir_all(&staging);
            return Err(e);
        }
    };

    let mut updated_binaries: Vec<String> = Vec::new();
    let mut files_written = 0usize;
    for (seq, name) in BINARY_NAMES.iter().enumerate() {
        let candidate = staging.join(name);
        if !candidate.is_file() {
            continue;
        }
        let target = install_dir.join(name);
        let data = fs::read(&candidate)?;
        replace_binary(&data, &target, seq)?;
        updated_binaries.push((*name).to_string());
        files_written += 1;
    }
    let staged_ui = staging.join("ui");
    if staged_ui.is_dir() {
        let target_ui = install_dir.join("ui");
        fs::create_dir_all(&target_ui)?;
        files_written += copy_dir_replace(&staged_ui, &target_ui)?;
    }
    let _ = fs::remove_dir_all(&staging);

    if updated_binaries.is_empty() {
        return Err(FetcherError::ExtractError(format!(
            "update archive '{asset_name}' did not contain any Sweat binaries"
        )));
    }
    let installed_version = tag.trim_start_matches('v').to_string();
    Ok(SelfUpdateData {
        previous_version: current,
        installed_version,
        install_dir: install_dir.to_string_lossy().to_string(),
        updated_binaries,
        files_written,
        sha256: actual,
        restart_required: true,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn version_comparison_and_digest_lookup() {
        assert!(is_newer("v0.2.0", "0.1.4"));
        assert!(!is_newer("v0.1.4", "0.1.4"));
        assert_eq!(parse_version("v1.2.3-rc1"), (1, 2, 3));
        let sums = "abc\n0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef  sweat-v0.1.5-windows-x86_64.zip\n";
        assert_eq!(
            digest_for(sums, "sweat-v0.1.5-windows-x86_64.zip").as_deref(),
            Some("0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef")
        );
        assert!(digest_for(sums, "other.zip").is_none());
    }

    #[test]
    fn normalize_digest_accepts_github_digest_and_bare_hex() {
        let hex = "e581d4091298180db7c540b8703ba3b89ccebd6debb178b6054ef571476eb5bb";
        assert_eq!(normalize_digest(&format!("sha256:{hex}")).as_deref(), Some(hex));
        assert_eq!(normalize_digest(hex).as_deref(), Some(hex));
        assert!(normalize_digest("sha256:abc").is_none());
        assert!(normalize_digest("").is_none());
    }

    #[test]
    fn wrapper_dir_is_stripped_and_paths_stay_safe() {
        assert_eq!(
            strip_wrapper_dir("sweat-v0.1.4-windows-x86_64/sweat.exe").as_deref(),
            Some("sweat.exe")
        );
        assert_eq!(strip_wrapper_dir("sweat.exe").as_deref(), Some("sweat.exe"));
        assert_eq!(strip_wrapper_dir("ui/index.html").as_deref(), Some("ui/index.html"));
        assert_eq!(
            strip_wrapper_dir("sweat-v0.1.4-windows-x86_64/ui/index.html").as_deref(),
            Some("ui/index.html")
        );
        assert!(safe_join(Path::new("/tmp/x"), "../evil").is_none());
        assert!(safe_join(Path::new("/tmp/x"), "ui/index.html").is_some());
        let json = serde_json::json!({"assets": [{"name": "a.zip", "browser_download_url": "https://x/a.zip", "size": 12, "digest": "sha256:abcd"}]});
        let (url, size, digest) = find_asset(&json, "a.zip");
        assert_eq!(url, "https://x/a.zip");
        assert_eq!(size, 12);
        assert_eq!(digest, "sha256:abcd");
        assert_eq!(find_asset(&json, "b.zip").0, "");
    }

    #[test]
    fn platform_asset_name_uses_tag_verbatim() {
        let name = platform_asset("v9.9.9");
        if cfg!(windows) {
            assert_eq!(name, "sweat-v9.9.9-windows-x86_64.zip");
        } else if cfg!(target_os = "linux") {
            assert_eq!(name, "sweat-v9.9.9-linux-x86_64.tar.gz");
        }
    }
}
