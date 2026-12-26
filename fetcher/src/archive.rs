use std::fs;
use std::io::{Cursor, Read};
use std::path::{Component, Path, PathBuf};

use flate2::read::GzDecoder;
use tar::{Archive, EntryType};

use crate::detect::sha256_file_tree;
use crate::protocol::{normalize_repo_path, FetcherError};

/// Safety limits against decompression bombs.
const MAX_EXTRACTED_FILES: usize = 20_000;
const MAX_EXTRACTED_BYTES: u64 = 256 * 1024 * 1024;

#[derive(Debug, Clone)]
pub struct ExtractResult {
    pub files: Vec<String>,
    pub sha256: String,
}

/// Extracts a `.tar.gz` archive (e.g. from GitHub codeload) into `dest_dir`,
/// stripping the top-level repository wrapper directory and optionally filtering
/// to `subpath`.
///
/// Enforces strict path-traversal and symlink-escape protection:
/// - Rejects any entry path containing `..`, absolute roots, drive prefixes, backslashes, or NULs.
/// - Rejects any symlink or hardlink within the extracted scope whose target is absolute or
///   escapes `dest_dir`.
/// - Verifies that every written file's destination remains inside canonical `dest_dir`.
pub fn extract_tarball_safe(
    tar_gz_bytes: &[u8],
    subpath: Option<&str>,
    dest_dir: &Path,
) -> Result<ExtractResult, FetcherError> {
    let normalized_subpath = match subpath {
        Some(sp) if !sp.trim().is_empty() => Some(normalize_repo_path(sp)?),
        _ => None,
    };

    fs::create_dir_all(dest_dir)?;
    let canonical_dest = fs::canonicalize(dest_dir)?;

    let decoder = GzDecoder::new(Cursor::new(tar_gz_bytes));
    let mut archive = Archive::new(decoder);
    let entries = archive
        .entries()
        .map_err(|e| FetcherError::ExtractError(format!("failed to read tar archive: {e}")))?;

    let mut extracted_records: Vec<(String, Vec<u8>)> = Vec::new();
    let mut total_bytes: u64 = 0;

    for entry_res in entries {
        let entry = entry_res.map_err(|e| {
            FetcherError::ExtractError(format!("corrupt tar archive entry: {e}"))
        })?;

        let entry_type = entry.header().entry_type();
        // Skip PAX global/extended metadata headers; tar crate uses them internally.
        if matches!(
            entry_type,
            EntryType::XGlobalHeader | EntryType::XHeader | EntryType::GNULongName | EntryType::GNULongLink
        ) {
            continue;
        }

        // Validate raw path bytes BEFORE any stripping or filtering so hostile archives
        // are always caught immediately.
        let raw_path_bytes = entry.path_bytes();
        let raw_path_str = std::str::from_utf8(raw_path_bytes.as_ref()).map_err(|_| {
            FetcherError::ExtractError("tar entry contains non-UTF-8 path".to_string())
        })?;

        let raw_segments = validate_and_split_raw_tar_path(raw_path_str)?;
        if raw_segments.is_empty() {
            continue;
        }

        // Strip GitHub's single top-level wrapper directory (e.g. "blood-dev/...").
        // If an entry has only 1 segment and is a directory, it is the wrapper dir itself.
        if raw_segments.len() == 1 {
            if entry_type.is_dir() {
                continue;
            }
            // Regular file or link directly at archive root with no wrapper dir:
            // Only keep if no subpath requested, or reject links escaping root.
            if matches!(entry_type, EntryType::Symlink | EntryType::Link) {
                validate_link_target(&entry, &[], raw_path_str)?;
                continue;
            }
            if normalized_subpath.is_some() {
                continue;
            }
        }

        let repo_rel_segments: &[String] = if raw_segments.len() > 1 {
            &raw_segments[1..]
        } else {
            &raw_segments[..]
        };

        // Determine relative destination segments after applying optional subpath filter.
        let dest_rel_segments: Vec<String> = match &normalized_subpath {
            None => repo_rel_segments.to_vec(),
            Some(sp) => {
                let sp_segs: Vec<&str> = sp.split('/').collect();
                if repo_rel_segments.len() < sp_segs.len() {
                    continue;
                }
                let prefix_matches = sp_segs
                    .iter()
                    .enumerate()
                    .all(|(i, s)| repo_rel_segments[i] == *s);
                if !prefix_matches {
                    continue;
                }
                if repo_rel_segments.len() == sp_segs.len() {
                    if entry_type.is_dir() {
                        // The subpath directory itself.
                        continue;
                    }
                    // Subpath pointed directly to a file: extract as basename in dest_dir.
                    vec![repo_rel_segments[repo_rel_segments.len() - 1].clone()]
                } else {
                    repo_rel_segments[sp_segs.len()..].to_vec()
                }
            }
        };

        if dest_rel_segments.is_empty() {
            continue;
        }

        // Handle symlinks & hardlinks strictly: reject any link targeting absolute paths
        // or escaping dest_dir. Even safe links are not materialized on disk so subsequent
        // entries can never write through a symlink.
        if matches!(entry_type, EntryType::Symlink | EntryType::Link) {
            let parent_segs = &dest_rel_segments[..dest_rel_segments.len() - 1];
            validate_link_target(&entry, parent_segs, raw_path_str)?;
            eprintln!(
                "sweat-fetcher: skipping safe intra-archive link '{}'",
                dest_rel_segments.join("/")
            );
            continue;
        }

        // Reject special device/FIFO nodes.
        if !entry_type.is_file() && !entry_type.is_dir() {
            return Err(FetcherError::ExtractError(format!(
                "unsupported tar entry type {:?} at '{}'",
                entry_type, raw_path_str
            )));
        }

        let rel_posix = dest_rel_segments.join("/");
        let mut target_path = dest_dir.to_path_buf();
        for seg in &dest_rel_segments {
            validate_dest_filename(seg)?;
            target_path.push(seg);
        }

        if entry_type.is_dir() {
            fs::create_dir_all(&target_path)?;
            verify_inside_dest(&canonical_dest, &target_path)?;
            continue;
        }

        // Regular file
        if extracted_records.len() >= MAX_EXTRACTED_FILES {
            return Err(FetcherError::ExtractError(format!(
                "archive exceeds maximum file limit ({MAX_EXTRACTED_FILES})"
            )));
        }

        let declared_size = entry.size();
        if total_bytes.saturating_add(declared_size) > MAX_EXTRACTED_BYTES {
            return Err(FetcherError::ExtractError(format!(
                "archive exceeds maximum extracted byte limit ({MAX_EXTRACTED_BYTES})"
            )));
        }

        let mut content = Vec::with_capacity(declared_size.min(4 * 1024 * 1024) as usize);
        let mut limited = entry.take(MAX_EXTRACTED_BYTES - total_bytes + 1);
        limited.read_to_end(&mut content).map_err(|e| {
            FetcherError::ExtractError(format!("failed reading tar entry '{}': {e}", rel_posix))
        })?;

        total_bytes = total_bytes.saturating_add(content.len() as u64);
        if total_bytes > MAX_EXTRACTED_BYTES {
            return Err(FetcherError::ExtractError(format!(
                "archive exceeds maximum extracted byte limit ({MAX_EXTRACTED_BYTES})"
            )));
        }

        if let Some(parent) = target_path.parent() {
            fs::create_dir_all(parent)?;
            verify_inside_dest(&canonical_dest, parent)?;
        }

        // Refuse to overwrite a pre-existing symlink at target_path.
        if let Ok(meta) = fs::symlink_metadata(&target_path) {
            if meta.file_type().is_symlink() {
                return Err(FetcherError::ExtractError(format!(
                    "refusing to write through symlink '{}'",
                    rel_posix
                )));
            }
        }

        fs::write(&target_path, &content)?;
        verify_inside_dest(&canonical_dest, &target_path)?;

        extracted_records.push((rel_posix, content));
    }

    if extracted_records.is_empty() {
        if let Some(sp) = normalized_subpath {
            return Err(FetcherError::NotFound {
                message: format!("subpath '{sp}' not found in repository archive"),
                http_status: None,
            });
        }
        return Err(FetcherError::ExtractError(
            "repository archive contained no extractable files".to_string(),
        ));
    }

    extracted_records.sort_by(|a, b| a.0.cmp(&b.0));

    let hash_inputs: Vec<(&str, &[u8])> = extracted_records
        .iter()
        .map(|(p, b)| (p.as_str(), b.as_slice()))
        .collect();
    let sha256 = sha256_file_tree(&hash_inputs);
    let files = extracted_records.into_iter().map(|(p, _)| p).collect();

    Ok(ExtractResult { files, sha256 })
}

/// Validates a raw tar entry path string and returns normalized path segments.
/// Rejects absolute paths, drive prefixes, backslashes, `..`, and NUL bytes.
fn validate_and_split_raw_tar_path(raw: &str) -> Result<Vec<String>, FetcherError> {
    if raw.contains('\0') {
        return Err(FetcherError::ExtractError(
            "tar entry path contains NUL byte".to_string(),
        ));
    }
    if raw.starts_with('/') || raw.starts_with('\\') {
        return Err(FetcherError::ExtractError(format!(
            "tar entry has absolute path '{raw}'"
        )));
    }
    if raw.contains('\\') {
        return Err(FetcherError::ExtractError(format!(
            "tar entry contains forbidden backslash '{raw}'"
        )));
    }
    // Reject Windows drive letter prefix like "C:foo" or "C:/foo".
    let bytes = raw.as_bytes();
    if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
        return Err(FetcherError::ExtractError(format!(
            "tar entry has Windows drive prefix '{raw}'"
        )));
    }

    let mut segments = Vec::new();
    for seg in raw.split('/') {
        if seg.is_empty() || seg == "." {
            continue;
        }
        if seg == ".." {
            return Err(FetcherError::ExtractError(format!(
                "tar entry contains path traversal '..' in '{raw}'"
            )));
        }
        segments.push(seg.to_string());
    }

    // Double-check via std::path::Path components for platform-specific edge cases.
    for comp in Path::new(raw).components() {
        match comp {
            Component::Normal(_) | Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(FetcherError::ExtractError(format!(
                    "tar entry has unsafe path component in '{raw}'"
                )));
            }
        }
    }

    Ok(segments)
}

/// Validates that a symlink or hardlink target cannot escape `dest_dir`.
fn validate_link_target<R: Read>(
    entry: &tar::Entry<'_, R>,
    parent_segments: &[String],
    raw_entry_path: &str,
) -> Result<(), FetcherError> {
    let link_name = entry
        .link_name()
        .map_err(|e| {
            FetcherError::ExtractError(format!("invalid link target for '{raw_entry_path}': {e}"))
        })?
        .ok_or_else(|| {
            FetcherError::ExtractError(format!("link entry '{raw_entry_path}' missing target"))
        })?;

    let target_str = link_name.to_str().ok_or_else(|| {
        FetcherError::ExtractError(format!(
            "link target for '{raw_entry_path}' is not valid UTF-8"
        ))
    })?;

    if target_str.contains('\0')
        || target_str.starts_with('/')
        || target_str.starts_with('\\')
        || target_str.contains('\\')
    {
        return Err(FetcherError::ExtractError(format!(
            "link '{raw_entry_path}' has forbidden absolute or backslash target '{target_str}'"
        )));
    }

    let bytes = target_str.as_bytes();
    if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
        return Err(FetcherError::ExtractError(format!(
            "link '{raw_entry_path}' has forbidden drive-letter target '{target_str}'"
        )));
    }

    // For hardlinks, tar targets are relative to the archive root; for symlinks,
    // targets are relative to the symlink's parent directory.
    let mut depth: isize = if entry.header().entry_type() == EntryType::Link {
        0
    } else {
        parent_segments.len() as isize
    };

    for seg in target_str.split('/') {
        if seg.is_empty() || seg == "." {
            continue;
        }
        if seg == ".." {
            depth -= 1;
            if depth < 0 {
                return Err(FetcherError::ExtractError(format!(
                    "link '{raw_entry_path}' -> '{target_str}' escapes destination directory"
                )));
            }
        } else {
            depth += 1;
        }
    }

    Ok(())
}

pub fn validate_dest_filename(name: &str) -> Result<(), FetcherError> {
    if name.is_empty()
        || name == "."
        || name == ".."
        || name.contains('/')
        || name.contains('\\')
        || name.contains('\0')
    {
        return Err(FetcherError::ExtractError(format!(
            "unsafe filename segment '{name}'"
        )));
    }
    Ok(())
}

fn verify_inside_dest(canonical_dest: &Path, candidate: &Path) -> Result<(), FetcherError> {
    let canonical_candidate: PathBuf = fs::canonicalize(candidate)?;
    if !canonical_candidate.starts_with(canonical_dest) {
        return Err(FetcherError::ExtractError(format!(
            "resolved path '{}' escapes destination '{}'",
            canonical_candidate.display(),
            canonical_dest.display()
        )));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use flate2::write::GzEncoder;
    use flate2::Compression;
    use std::sync::atomic::{AtomicU64, Ordering};
    use tar::Header;

    static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);

    struct TestDir(PathBuf);

    impl TestDir {
        fn new(label: &str) -> Self {
            let n = TEMP_COUNTER.fetch_add(1, Ordering::Relaxed);
            let dir = std::env::temp_dir().join(format!(
                "sweat_fetcher_archive_test_{}_{}_{}",
                std::process::id(),
                label,
                n
            ));
            let _ = fs::remove_dir_all(&dir);
            fs::create_dir_all(&dir).unwrap();
            Self(dir)
        }
    }

    impl Drop for TestDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    /// Builds a tar.gz directly using raw header bytes so we can test malicious paths
    /// that `tar::Builder::append_path` would itself reject.
    fn build_raw_tar_gz(entries: &[(&str, EntryType, Option<&str>, &[u8])]) -> Vec<u8> {
        let mut tar_buf = Vec::new();
        {
            let mut builder = tar::Builder::new(&mut tar_buf);
            for &(path, entry_type, link_target, data) in entries {
                let mut header = Header::new_gnu();
                header.set_entry_type(entry_type);
                header.set_size(data.len() as u64);
                header.set_mode(0o644);
                // Write raw path bytes into GNU header name field directly to allow testing `..` and `/abs`
                {
                    let raw_hdr = header.as_gnu_mut().unwrap();
                    raw_hdr.name.fill(0);
                    let pbytes = path.as_bytes();
                    raw_hdr.name[..pbytes.len()].copy_from_slice(pbytes);
                    if let Some(lt) = link_target {
                        raw_hdr.linkname.fill(0);
                        let lbytes = lt.as_bytes();
                        raw_hdr.linkname[..lbytes.len()].copy_from_slice(lbytes);
                    }
                }
                header.set_cksum();
                builder.append(&header, data).unwrap();
            }
            builder.finish().unwrap();
        }

        let mut gz = GzEncoder::new(Vec::new(), Compression::default());
        std::io::Write::write_all(&mut gz, &tar_buf).unwrap();
        gz.finish().unwrap()
    }

    #[test]
    fn extracts_subpath_and_computes_deterministic_sha256() {
        let archive = build_raw_tar_gz(&[
            ("blood-dev/", EntryType::Directory, None, b""),
            ("blood-dev/README.md", EntryType::Regular, None, b"root readme"),
            ("blood-dev/skills/blood/", EntryType::Directory, None, b""),
            (
                "blood-dev/skills/blood/SKILL.md",
                EntryType::Regular,
                None,
                b"# Blood Skill\n",
            ),
            (
                "blood-dev/skills/blood/refs/std.md",
                EntryType::Regular,
                None,
                b"# Stdlib\n",
            ),
            (
                "blood-dev/skills/other/SKILL.md",
                EntryType::Regular,
                None,
                b"other skill",
            ),
        ]);

        let dir = TestDir::new("subpath_ok");
        let res = extract_tarball_safe(&archive, Some("skills/blood"), &dir.0)
            .expect("subpath extraction should succeed");

        assert_eq!(res.files, vec!["SKILL.md", "refs/std.md"]);
        assert_eq!(res.sha256.len(), 64);
        assert_eq!(
            fs::read_to_string(dir.0.join("SKILL.md")).unwrap(),
            "# Blood Skill\n"
        );
        assert_eq!(
            fs::read_to_string(dir.0.join("refs").join("std.md")).unwrap(),
            "# Stdlib\n"
        );
        assert!(!dir.0.join("README.md").exists());
    }

    #[test]
    fn rejects_parent_dir_traversal() {
        let archive = build_raw_tar_gz(&[(
            "repo-main/../../evil.txt",
            EntryType::Regular,
            None,
            b"pwned",
        )]);
        let dir = TestDir::new("dotdot");
        let err = extract_tarball_safe(&archive, None, &dir.0).unwrap_err();
        assert_eq!(
            err.to_error_body().code,
            crate::protocol::ErrorCode::ExtractError
        );
    }

    #[test]
    fn rejects_absolute_path_entry() {
        let archive = build_raw_tar_gz(&[(
            "/etc/evil.txt",
            EntryType::Regular,
            None,
            b"pwned",
        )]);
        let dir = TestDir::new("abs_path");
        let err = extract_tarball_safe(&archive, None, &dir.0).unwrap_err();
        assert_eq!(
            err.to_error_body().code,
            crate::protocol::ErrorCode::ExtractError
        );
    }

    #[test]
    fn rejects_windows_drive_prefix_entry() {
        let archive = build_raw_tar_gz(&[(
            "C:/evil.txt",
            EntryType::Regular,
            None,
            b"pwned",
        )]);
        let dir = TestDir::new("drive_prefix");
        let err = extract_tarball_safe(&archive, None, &dir.0).unwrap_err();
        assert_eq!(
            err.to_error_body().code,
            crate::protocol::ErrorCode::ExtractError
        );
    }

    #[test]
    fn rejects_symlink_escaping_dest_dir() {
        let archive = build_raw_tar_gz(&[
            (
                "repo-main/escape_link",
                EntryType::Symlink,
                Some("../../outside.txt"),
                b"",
            ),
            ("repo-main/SKILL.md", EntryType::Regular, None, b"ok"),
        ]);
        let dir = TestDir::new("symlink_escape");
        let err = extract_tarball_safe(&archive, None, &dir.0).unwrap_err();
        assert_eq!(
            err.to_error_body().code,
            crate::protocol::ErrorCode::ExtractError
        );
    }

    #[test]
    fn rejects_absolute_symlink_target() {
        let archive = build_raw_tar_gz(&[(
            "repo-main/sub/abs_link",
            EntryType::Symlink,
            Some("/etc/passwd"),
            b"",
        )]);
        let dir = TestDir::new("symlink_abs");
        let err = extract_tarball_safe(&archive, Some("sub"), &dir.0).unwrap_err();
        assert_eq!(
            err.to_error_body().code,
            crate::protocol::ErrorCode::ExtractError
        );
    }

    #[test]
    fn rejects_hardlink_escaping_dest_dir() {
        let archive = build_raw_tar_gz(&[(
            "repo-main/hard_escape",
            EntryType::Link,
            Some("../secret.txt"),
            b"",
        )]);
        let dir = TestDir::new("hardlink_escape");
        let err = extract_tarball_safe(&archive, None, &dir.0).unwrap_err();
        assert_eq!(
            err.to_error_body().code,
            crate::protocol::ErrorCode::ExtractError
        );
    }

    #[test]
    fn missing_subpath_returns_not_found() {
        let archive = build_raw_tar_gz(&[(
            "repo-main/README.md",
            EntryType::Regular,
            None,
            b"hi",
        )]);
        let dir = TestDir::new("missing_subpath");
        let err = extract_tarball_safe(&archive, Some("does/not/exist"), &dir.0).unwrap_err();
        assert_eq!(
            err.to_error_body().code,
            crate::protocol::ErrorCode::NotFound
        );
    }
}
