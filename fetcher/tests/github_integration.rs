use std::fs;
use std::io::Write;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};

use sweat_fetcher::client::FetcherClient;
use sweat_fetcher::protocol::{
    ErrorCode, FetchFileRequest, FetchRegistryRequest, FetchRepoRequest, Request, ResponseData,
};

static TEST_DIR_SEQ: AtomicU64 = AtomicU64::new(0);

struct TempDir(PathBuf);

impl TempDir {
    fn new(prefix: &str) -> Self {
        let seq = TEST_DIR_SEQ.fetch_add(1, Ordering::Relaxed);
        let dir = std::env::temp_dir().join(format!(
            "sweat_fetcher_integ_{}_{}_{}",
            std::process::id(),
            prefix,
            seq
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        Self(dir)
    }
}

impl Drop for TempDir {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

#[tokio::test]
async fn real_github_fetch_file_anomalyco_blood_skill() {
    let client = FetcherClient::from_env().expect("HTTP client should initialize");
    let dir = TempDir::new("blood_file");

    let resp = client
        .execute(Request::FetchFile(FetchFileRequest {
            owner: "anomalyco".to_string(),
            repo: "blood".to_string(),
            git_ref: Some("dev".to_string()),
            path: "skills/blood/SKILL.md".to_string(),
            dest_dir: dir.0.to_string_lossy().into_owned(),
        }))
        .await;

    assert!(resp.ok, "fetch_file failed: {:?}", resp.error);
    assert_eq!(resp.protocol, 1);
    assert_eq!(resp.op, "fetch_file");
    assert!(resp.error.is_none());

    let Some(ResponseData::Artifact(data)) = resp.data else {
        panic!("expected Artifact data");
    };

    assert_eq!(data.strategy, "raw");
    assert_eq!(
        data.source_url,
        "https://raw.githubusercontent.com/anomalyco/blood/dev/skills/blood/SKILL.md"
    );
    assert_eq!(data.resolved_ref, "dev");
    assert_eq!(data.file_count, 1);
    assert_eq!(data.detected_kind, "skill");
    assert_eq!(data.entrypoint, "SKILL.md");
    assert_eq!(data.files, vec!["SKILL.md"]);
    assert_eq!(data.sha256.len(), 64);
    assert!(data.bytes_downloaded > 100);

    let written = fs::read_to_string(dir.0.join("SKILL.md")).expect("SKILL.md should exist");
    assert!(!written.trim().is_empty());
}

#[tokio::test]
async fn real_github_fetch_repo_subpath_anomalyco_blood_skills() {
    let client = FetcherClient::from_env().expect("HTTP client should initialize");
    let dir = TempDir::new("blood_repo_subpath");

    let resp = client
        .execute(Request::FetchRepo(FetchRepoRequest {
            owner: "anomalyco".to_string(),
            repo: "blood".to_string(),
            git_ref: Some("dev".to_string()),
            subpath: Some("skills/blood".to_string()),
            dest_dir: dir.0.to_string_lossy().into_owned(),
        }))
        .await;

    assert!(resp.ok, "fetch_repo failed: {:?}", resp.error);
    assert_eq!(resp.protocol, 1);
    assert_eq!(resp.op, "fetch_repo");
    assert!(resp.error.is_none());

    let Some(ResponseData::Artifact(data)) = resp.data else {
        panic!("expected Artifact data");
    };

    assert_eq!(data.strategy, "tarball");
    assert_eq!(
        data.source_url,
        "https://codeload.github.com/anomalyco/blood/tar.gz/refs/heads/dev"
    );
    assert_eq!(data.resolved_ref, "dev");
    assert!(data.file_count >= 1);
    assert_eq!(data.detected_kind, "skill");
    assert_eq!(data.entrypoint, "SKILL.md");
    assert!(data.files.iter().any(|f| f == "SKILL.md"));
    assert_eq!(data.sha256.len(), 64);
    assert!(data.bytes_downloaded > 1000);

    let skill_path = dir.0.join("SKILL.md");
    assert!(skill_path.is_file(), "SKILL.md must be extracted to dest_dir");
    // Ensure files outside subpath were NOT extracted.
    assert!(
        !dir.0.join("Cargo.toml").exists() && !dir.0.join("README.md").exists(),
        "files outside subpath must not leak into dest_dir"
    );
}

#[tokio::test]
async fn real_github_fetch_registry_with_etag_not_modified() {
    let client = FetcherClient::from_env().expect("HTTP client should initialize");
    let dir = TempDir::new("blood_registry_etag");
    let dest = dir.0.join("SKILL.md");

    let resp1 = client
        .execute(Request::FetchRegistry(FetchRegistryRequest {
            url: None,
            owner: Some("anomalyco".to_string()),
            repo: Some("blood".to_string()),
            git_ref: Some("dev".to_string()),
            path: Some("skills/blood/SKILL.md".to_string()),
            dest_path: dest.to_string_lossy().into_owned(),
            etag: None,
        }))
        .await;

    assert!(resp1.ok, "fetch_registry #1 failed: {:?}", resp1.error);
    let Some(ResponseData::Registry(d1)) = resp1.data else {
        panic!("expected Registry data");
    };
    assert!(!d1.not_modified);
    assert!(d1.bytes > 100);
    assert_eq!(d1.sha256.len(), 64);
    assert!(d1.etag.is_some(), "GitHub raw should return an ETag");

    // Second request with returned ETag should hit 304 Not Modified without rewriting file.
    let resp2 = client
        .execute(Request::FetchRegistry(FetchRegistryRequest {
            url: Some(d1.source_url.clone()),
            owner: None,
            repo: None,
            git_ref: None,
            path: None,
            dest_path: dest.to_string_lossy().into_owned(),
            etag: d1.etag.clone(),
        }))
        .await;

    assert!(resp2.ok, "fetch_registry #2 failed: {:?}", resp2.error);
    let Some(ResponseData::Registry(d2)) = resp2.data else {
        panic!("expected Registry data");
    };
    assert!(d2.not_modified);
    assert_eq!(d2.sha256, d1.sha256);
    assert_eq!(d2.bytes, d1.bytes);
}

#[test]
fn binary_stdin_stdout_ping_and_error_exit_zero() {
    let bin = env!("CARGO_BIN_EXE_sweat-fetcher");

    // 1. Valid ping via stdin -> single-line JSON on stdout, exit code 0.
    let mut child = Command::new(bin)
        .env_remove("GITHUB_TOKEN")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("failed to spawn sweat-fetcher");

    child
        .stdin
        .as_mut()
        .unwrap()
        .write_all(br#"{"protocol":1,"op":"ping"}"#)
        .unwrap();
    let out = child.wait_with_output().unwrap();
    assert!(
        out.status.success(),
        "expected exit code 0, got {:?}, stderr={}",
        out.status,
        String::from_utf8_lossy(&out.stderr)
    );
    let stdout = String::from_utf8(out.stdout).unwrap();
    assert_eq!(stdout.lines().count(), 1, "stdout must be a single line");
    let v: serde_json::Value = serde_json::from_str(stdout.trim()).unwrap();
    assert_eq!(v["protocol"], 1);
    assert_eq!(v["ok"], true);
    assert_eq!(v["op"], "ping");
    assert_eq!(v["data"]["fetcher_version"], "0.1.0");
    assert_eq!(v["data"]["github_token_present"], false);
    assert!(v["error"].is_null());

    // 2. Domain / request error still exits 0 with ok=false JSON on stdout.
    let mut child2 = Command::new(bin)
        .env("GITHUB_TOKEN", "dummy_token_value")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("failed to spawn sweat-fetcher");
    child2
        .stdin
        .as_mut()
        .unwrap()
        .write_all(br#"{"protocol":1,"op":"ping"}"#)
        .unwrap();
    let out2 = child2.wait_with_output().unwrap();
    assert!(out2.status.success());
    let stdout2 = String::from_utf8(out2.stdout).unwrap();
    assert!(
        !stdout2.contains("dummy_token_value"),
        "GITHUB_TOKEN value must NEVER appear in stdout JSON"
    );
    let v2: serde_json::Value = serde_json::from_str(stdout2.trim()).unwrap();
    assert_eq!(v2["data"]["github_token_present"], true);

    // 3. Invalid request exits 0 with structured INVALID_REQUEST error.
    let mut child3 = Command::new(bin)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("failed to spawn sweat-fetcher");
    child3
        .stdin
        .as_mut()
        .unwrap()
        .write_all(br#"{"protocol":99,"op":"ping"}"#)
        .unwrap();
    let out3 = child3.wait_with_output().unwrap();
    assert!(out3.status.success(), "structured error must exit 0");
    let v3: serde_json::Value = serde_json::from_str(
        String::from_utf8(out3.stdout).unwrap().trim(),
    )
    .unwrap();
    assert_eq!(v3["ok"], false);
    assert_eq!(
        serde_json::from_value::<ErrorCode>(v3["error"]["code"].clone()).unwrap(),
        ErrorCode::InvalidRequest
    );
}
