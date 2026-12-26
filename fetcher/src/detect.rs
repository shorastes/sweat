use sha2::{Digest, Sha256};

/// Computes lowercase hex SHA-256 of a byte slice.
pub fn sha256_bytes(data: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(data);
    hex::encode(hasher.finalize())
}

/// Computes a deterministic SHA-256 over a set of `(relative_posix_path, bytes)` entries.
/// Entries are sorted by relative path so archive order or filesystem traversal order
/// never affects the digest.
pub fn sha256_file_tree(entries: &[(&str, &[u8])]) -> String {
    let mut sorted: Vec<(&str, &[u8])> = entries.to_vec();
    sorted.sort_by(|a, b| a.0.cmp(b.0));

    let mut hasher = Sha256::new();
    for (path, bytes) in sorted {
        hasher.update(path.as_bytes());
        hasher.update([0u8]);
        hasher.update((bytes.len() as u64).to_le_bytes());
        hasher.update(bytes);
        hasher.update([0u8]);
    }
    hex::encode(hasher.finalize())
}

/// Detects artifact kind and entrypoint for a single downloaded file.
pub fn detect_single_file(filename: &str) -> (String, String) {
    let base = file_basename(filename);
    let kind = if base.eq_ignore_ascii_case("SKILL.md") {
        "skill"
    } else if base.eq_ignore_ascii_case("mcp.json")
        || base.eq_ignore_ascii_case("server.json")
        || base.eq_ignore_ascii_case(".mcp.json")
    {
        "mcp"
    } else if base.eq_ignore_ascii_case("AGENTS.md")
        || base.eq_ignore_ascii_case("CLAUDE.md")
        || has_md_extension(base)
    {
        "instruction"
    } else {
        "plugin"
    };
    (kind.to_string(), filename.to_string())
}

/// Detects artifact kind and entrypoint for a set of extracted relative forward-slash file paths.
pub fn detect_artifact(files: &[String]) -> (String, String) {
    if files.is_empty() {
        return ("plugin".to_string(), String::new());
    }
    if files.len() == 1 {
        return detect_single_file(&files[0]);
    }

    // 1. Skill: SKILL.md (prefer shallowest, then lexicographical)
    if let Some(skill) = find_preferred_by_name(files, &["SKILL.md"]) {
        return ("skill".to_string(), skill);
    }

    // 2. MCP: mcp.json / server.json / .mcp.json
    if let Some(mcp) = find_preferred_by_name(files, &["mcp.json", "server.json", ".mcp.json"]) {
        return ("mcp".to_string(), mcp);
    }

    // 3. Explicit instruction files: AGENTS.md / CLAUDE.md
    if let Some(inst) = find_preferred_by_name(files, &["AGENTS.md", "CLAUDE.md"]) {
        return ("instruction".to_string(), inst);
    }

    // 4. Markdown-only folder -> instruction
    if files.iter().all(|f| has_md_extension(file_basename(f))) {
        let mut sorted: Vec<&String> = files.iter().collect();
        sorted.sort_by(|a, b| path_depth(a).cmp(&path_depth(b)).then_with(|| a.cmp(b)));
        let entry = sorted
            .iter()
            .find(|p| !file_basename(p).eq_ignore_ascii_case("README.md"))
            .or_else(|| sorted.first())
            .map(|s| (*s).clone())
            .unwrap_or_default();
        return ("instruction".to_string(), entry);
    }

    // 5. Fallback: plugin
    if let Some(entry) = find_preferred_by_name(
        files,
        &[
            "plugin.json",
            "package.json",
            "index.ts",
            "index.js",
            "README.md",
        ],
    ) {
        return ("plugin".to_string(), entry);
    }

    let mut sorted = files.to_vec();
    sorted.sort();
    ("plugin".to_string(), sorted[0].clone())
}

fn file_basename(path: &str) -> &str {
    path.rsplit('/').next().unwrap_or(path)
}

fn path_depth(path: &str) -> usize {
    path.matches('/').count()
}

fn has_md_extension(name: &str) -> bool {
    name.len() > 3 && name[name.len() - 3..].eq_ignore_ascii_case(".md")
}

fn find_preferred_by_name(files: &[String], candidates: &[&str]) -> Option<String> {
    // Check shallowest match per candidate priority (root level wins over nested).
    let mut best: Option<(usize, usize, &String)> = None;
    for file in files {
        let base = file_basename(file);
        if let Some(cand_idx) = candidates.iter().position(|c| base.eq_ignore_ascii_case(c)) {
            let depth = path_depth(file);
            let key = (depth, cand_idx, file);
            match best {
                None => best = Some(key),
                Some(prev) if key < prev => best = Some(key),
                _ => {}
            }
        }
    }
    best.map(|(_, _, path)| path.clone())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn single_file_detection_matches_spec() {
        assert_eq!(
            detect_single_file("SKILL.md"),
            ("skill".to_string(), "SKILL.md".to_string())
        );
        assert_eq!(
            detect_single_file("mcp.json"),
            ("mcp".to_string(), "mcp.json".to_string())
        );
        assert_eq!(
            detect_single_file("server.json"),
            ("mcp".to_string(), "server.json".to_string())
        );
        assert_eq!(
            detect_single_file("AGENTS.md"),
            ("instruction".to_string(), "AGENTS.md".to_string())
        );
        assert_eq!(
            detect_single_file("CLAUDE.md"),
            ("instruction".to_string(), "CLAUDE.md".to_string())
        );
        assert_eq!(
            detect_single_file("guidelines.md"),
            ("instruction".to_string(), "guidelines.md".to_string())
        );
        assert_eq!(
            detect_single_file("plugin.json"),
            ("plugin".to_string(), "plugin.json".to_string())
        );
        assert_eq!(
            detect_single_file("tool.ts"),
            ("plugin".to_string(), "tool.ts".to_string())
        );
    }

    #[test]
    fn multi_file_detection_prioritizes_correctly() {
        let files = vec![
            "references/guide.md".to_string(),
            "SKILL.md".to_string(),
            "scripts/check.sh".to_string(),
        ];
        assert_eq!(
            detect_artifact(&files),
            ("skill".to_string(), "SKILL.md".to_string())
        );

        let mcp_files = vec!["README.md".to_string(), "mcp.json".to_string()];
        assert_eq!(
            detect_artifact(&mcp_files),
            ("mcp".to_string(), "mcp.json".to_string())
        );

        let inst_files = vec!["README.md".to_string(), "AGENTS.md".to_string()];
        assert_eq!(
            detect_artifact(&inst_files),
            ("instruction".to_string(), "AGENTS.md".to_string())
        );

        let md_only = vec!["README.md".to_string(), "rules.md".to_string()];
        assert_eq!(
            detect_artifact(&md_only),
            ("instruction".to_string(), "rules.md".to_string())
        );

        let plugin_files = vec![
            "README.md".to_string(),
            "package.json".to_string(),
            "src/index.ts".to_string(),
        ];
        assert_eq!(
            detect_artifact(&plugin_files),
            ("plugin".to_string(), "package.json".to_string())
        );
    }

    #[test]
    fn tree_sha256_is_order_independent() {
        let a = sha256_file_tree(&[("a.md", b"hello"), ("sub/b.md", b"world")]);
        let b = sha256_file_tree(&[("sub/b.md", b"world"), ("a.md", b"hello")]);
        assert_eq!(a, b);
        assert_eq!(a.len(), 64);
    }
}
