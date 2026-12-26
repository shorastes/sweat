use serde::{Deserialize, Serialize};
use thiserror::Error;

pub const PROTOCOL_VERSION: u32 = 1;
pub const FETCHER_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct RawEnvelope {
    #[serde(default)]
    pub protocol: Option<u32>,
    #[serde(default)]
    pub op: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
pub enum Request {
    Ping {},
    FetchRegistry(FetchRegistryRequest),
    FetchFile(FetchFileRequest),
    FetchRepo(FetchRepoRequest),
}

impl Request {
    pub fn op_name(&self) -> &'static str {
        match self {
            Request::Ping {} => "ping",
            Request::FetchRegistry(_) => "fetch_registry",
            Request::FetchFile(_) => "fetch_file",
            Request::FetchRepo(_) => "fetch_repo",
        }
    }
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Deserialize)]
pub struct FetchRegistryRequest {
    #[serde(default)]
    pub url: Option<String>,
    #[serde(default)]
    pub owner: Option<String>,
    #[serde(default)]
    pub repo: Option<String>,
    #[serde(default)]
    pub git_ref: Option<String>,
    #[serde(default)]
    pub path: Option<String>,
    #[serde(default)]
    pub dest_path: String,
    #[serde(default)]
    pub etag: Option<String>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Deserialize)]
pub struct FetchFileRequest {
    #[serde(default)]
    pub owner: String,
    #[serde(default)]
    pub repo: String,
    #[serde(default)]
    pub git_ref: Option<String>,
    #[serde(default)]
    pub path: String,
    #[serde(default)]
    pub dest_dir: String,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Deserialize)]
pub struct FetchRepoRequest {
    #[serde(default)]
    pub owner: String,
    #[serde(default)]
    pub repo: String,
    #[serde(default)]
    pub git_ref: Option<String>,
    #[serde(default)]
    pub subpath: Option<String>,
    #[serde(default)]
    pub dest_dir: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Response<T> {
    pub protocol: u32,
    pub ok: bool,
    pub op: String,
    pub data: Option<T>,
    pub error: Option<ErrorBody>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(untagged)]
pub enum ResponseData {
    Ping(PingData),
    Registry(FetchRegistryData),
    Artifact(FetchArtifactData),
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PingData {
    pub fetcher_version: String,
    pub github_token_present: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FetchRegistryData {
    pub source_url: String,
    pub dest_path: String,
    pub not_modified: bool,
    pub etag: Option<String>,
    pub sha256: String,
    pub bytes: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FetchArtifactData {
    pub strategy: String,
    pub source_url: String,
    pub resolved_ref: String,
    pub dest_dir: String,
    pub sha256: String,
    pub bytes_downloaded: u64,
    pub file_count: usize,
    pub detected_kind: String,
    pub entrypoint: String,
    pub files: Vec<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ErrorCode {
    InvalidRequest,
    NotFound,
    AuthRequired,
    RateLimited,
    HttpError,
    NetworkError,
    ExtractError,
    IoError,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ErrorBody {
    pub code: ErrorCode,
    pub message: String,
    pub http_status: Option<u16>,
    pub retryable: bool,
}

#[derive(Debug, Error)]
pub enum FetcherError {
    #[error("{0}")]
    InvalidRequest(String),

    #[error("{message}")]
    NotFound {
        message: String,
        http_status: Option<u16>,
    },

    #[error("{message}")]
    AuthRequired {
        message: String,
        http_status: Option<u16>,
    },

    #[error("{message}")]
    RateLimited {
        message: String,
        http_status: Option<u16>,
    },

    #[error("{message}")]
    HttpError {
        message: String,
        http_status: u16,
        retryable: bool,
    },

    #[error("{0}")]
    NetworkError(String),

    #[error("{0}")]
    ExtractError(String),

    #[error("{0}")]
    IoError(String),
}

impl FetcherError {
    pub fn to_error_body(&self) -> ErrorBody {
        match self {
            FetcherError::InvalidRequest(msg) => ErrorBody {
                code: ErrorCode::InvalidRequest,
                message: msg.clone(),
                http_status: None,
                retryable: false,
            },
            FetcherError::NotFound {
                message,
                http_status,
            } => ErrorBody {
                code: ErrorCode::NotFound,
                message: message.clone(),
                http_status: *http_status,
                retryable: false,
            },
            FetcherError::AuthRequired {
                message,
                http_status,
            } => ErrorBody {
                code: ErrorCode::AuthRequired,
                message: message.clone(),
                http_status: *http_status,
                retryable: false,
            },
            FetcherError::RateLimited {
                message,
                http_status,
            } => ErrorBody {
                code: ErrorCode::RateLimited,
                message: message.clone(),
                http_status: *http_status,
                retryable: true,
            },
            FetcherError::HttpError {
                message,
                http_status,
                retryable,
            } => ErrorBody {
                code: ErrorCode::HttpError,
                message: message.clone(),
                http_status: Some(*http_status),
                retryable: *retryable,
            },
            FetcherError::NetworkError(msg) => ErrorBody {
                code: ErrorCode::NetworkError,
                message: msg.clone(),
                http_status: None,
                retryable: true,
            },
            FetcherError::ExtractError(msg) => ErrorBody {
                code: ErrorCode::ExtractError,
                message: msg.clone(),
                http_status: None,
                retryable: false,
            },
            FetcherError::IoError(msg) => ErrorBody {
                code: ErrorCode::IoError,
                message: msg.clone(),
                http_status: None,
                retryable: false,
            },
        }
    }
}

impl From<std::io::Error> for FetcherError {
    fn from(err: std::io::Error) -> Self {
        FetcherError::IoError(err.to_string())
    }
}

impl Response<ResponseData> {
    pub fn ok(op: impl Into<String>, data: ResponseData) -> Self {
        Self {
            protocol: PROTOCOL_VERSION,
            ok: true,
            op: op.into(),
            data: Some(data),
            error: None,
        }
    }

    pub fn err(op: impl Into<String>, error: FetcherError) -> Self {
        Self {
            protocol: PROTOCOL_VERSION,
            ok: false,
            op: op.into(),
            data: None,
            error: Some(error.to_error_body()),
        }
    }
}

/// Returns trimmed non-empty string slice from an optional string.
pub fn non_empty(opt: &Option<String>) -> Option<&str> {
    opt.as_deref().map(str::trim).filter(|s| !s.is_empty())
}

/// Parses and validates a raw JSON request string.
/// Returns `(op_name, Request)` on success, or `(best_effort_op_name, FetcherError)` on error.
pub fn parse_request(input: &str) -> Result<Request, (String, FetcherError)> {
    let trimmed = input.trim_start_matches('\u{FEFF}').trim();
    if trimmed.is_empty() {
        return Err((
            "unknown".to_string(),
            FetcherError::InvalidRequest("empty request on stdin".to_string()),
        ));
    }

    let value: serde_json::Value = serde_json::from_str(trimmed).map_err(|e| {
        (
            "unknown".to_string(),
            FetcherError::InvalidRequest(format!("invalid JSON request: {e}")),
        )
    })?;

    let obj = value.as_object().ok_or_else(|| {
        (
            "unknown".to_string(),
            FetcherError::InvalidRequest("request root must be a JSON object".to_string()),
        )
    })?;

    let op_name = obj
        .get("op")
        .and_then(|v| v.as_str())
        .map(str::to_string)
        .unwrap_or_else(|| "unknown".to_string());

    // Security rule: NEVER accept GITHUB_TOKEN in JSON payload.
    for key in obj.keys() {
        if key.eq_ignore_ascii_case("github_token") {
            return Err((
                op_name,
                FetcherError::InvalidRequest(
                    "github_token must not be passed in JSON; use GITHUB_TOKEN env var".to_string(),
                ),
            ));
        }
    }

    // Validate protocol version.
    match obj.get("protocol").and_then(|v| v.as_u64()) {
        Some(v) if v == u64::from(PROTOCOL_VERSION) => {}
        Some(other) => {
            return Err((
                op_name,
                FetcherError::InvalidRequest(format!(
                    "unsupported protocol version {other}; expected {PROTOCOL_VERSION}"
                )),
            ));
        }
        None => {
            return Err((
                op_name,
                FetcherError::InvalidRequest(format!(
                    "missing or invalid integer 'protocol' field; expected {PROTOCOL_VERSION}"
                )),
            ));
        }
    }

    if !obj.get("op").is_some_and(|v| v.is_string()) {
        return Err((
            "unknown".to_string(),
            FetcherError::InvalidRequest("missing or non-string 'op' field".to_string()),
        ));
    }

    let req: Request = serde_json::from_value(value).map_err(|e| {
        (
            op_name.clone(),
            FetcherError::InvalidRequest(format!("invalid request for op '{op_name}': {e}")),
        )
    })?;

    validate_request(&req).map_err(|e| (req.op_name().to_string(), e))?;
    Ok(req)
}

fn validate_request(req: &Request) -> Result<(), FetcherError> {
    match req {
        Request::Ping {} => Ok(()),
        Request::FetchRegistry(r) => {
            if r.dest_path.trim().is_empty() {
                return Err(FetcherError::InvalidRequest(
                    "fetch_registry requires non-empty 'dest_path'".to_string(),
                ));
            }
            let has_url = non_empty(&r.url).is_some();
            let has_owner = non_empty(&r.owner).is_some();
            let has_repo = non_empty(&r.repo).is_some();
            if !has_url && !(has_owner && has_repo) {
                return Err(FetcherError::InvalidRequest(
                    "fetch_registry requires either 'url' or both 'owner' and 'repo'".to_string(),
                ));
            }
            if let Some(url) = non_empty(&r.url) {
                let parsed = reqwest::Url::parse(url).map_err(|e| {
                    FetcherError::InvalidRequest(format!("invalid 'url': {e}"))
                })?;
                if parsed.scheme() != "http" && parsed.scheme() != "https" {
                    return Err(FetcherError::InvalidRequest(format!(
                        "unsupported URL scheme '{}'; expected http or https",
                        parsed.scheme()
                    )));
                }
            }
            if has_owner {
                validate_github_ident("owner", non_empty(&r.owner).unwrap())?;
            }
            if has_repo {
                validate_github_ident("repo", non_empty(&r.repo).unwrap())?;
            }
            if let Some(git_ref) = non_empty(&r.git_ref) {
                validate_git_ref(git_ref)?;
            }
            if let Some(path) = non_empty(&r.path) {
                validate_repo_relative_path("path", path)?;
            }
            Ok(())
        }
        Request::FetchFile(r) => {
            validate_github_ident("owner", r.owner.trim())?;
            validate_github_ident("repo", r.repo.trim())?;
            if let Some(git_ref) = non_empty(&r.git_ref) {
                validate_git_ref(git_ref)?;
            }
            validate_repo_relative_path("path", r.path.trim())?;
            if r.dest_dir.trim().is_empty() {
                return Err(FetcherError::InvalidRequest(
                    "fetch_file requires non-empty 'dest_dir'".to_string(),
                ));
            }
            Ok(())
        }
        Request::FetchRepo(r) => {
            validate_github_ident("owner", r.owner.trim())?;
            validate_github_ident("repo", r.repo.trim())?;
            if let Some(git_ref) = non_empty(&r.git_ref) {
                validate_git_ref(git_ref)?;
            }
            if let Some(subpath) = non_empty(&r.subpath) {
                validate_repo_relative_path("subpath", subpath)?;
            }
            if r.dest_dir.trim().is_empty() {
                return Err(FetcherError::InvalidRequest(
                    "fetch_repo requires non-empty 'dest_dir'".to_string(),
                ));
            }
            Ok(())
        }
    }
}

pub fn validate_github_ident(field: &str, value: &str) -> Result<(), FetcherError> {
    if value.is_empty() {
        return Err(FetcherError::InvalidRequest(format!(
            "missing or empty '{field}'"
        )));
    }
    if value.contains('/')
        || value.contains('\\')
        || value.contains("..")
        || value.contains('\0')
        || value.chars().any(char::is_whitespace)
    {
        return Err(FetcherError::InvalidRequest(format!(
            "invalid GitHub {field} '{value}'"
        )));
    }
    Ok(())
}

pub fn validate_git_ref(value: &str) -> Result<(), FetcherError> {
    if value.is_empty()
        || value.contains('\\')
        || value.contains("..")
        || value.contains('\0')
        || value.chars().any(char::is_whitespace)
    {
        return Err(FetcherError::InvalidRequest(format!(
            "invalid git_ref '{value}'"
        )));
    }
    Ok(())
}

pub fn normalize_repo_path(raw: &str) -> Result<String, FetcherError> {
    let replaced = raw.trim().replace('\\', "/");
    let trimmed = replaced.trim_matches('/');
    if trimmed.is_empty() {
        return Err(FetcherError::InvalidRequest(
            "repository path must not be empty".to_string(),
        ));
    }
    if trimmed.contains('\0') {
        return Err(FetcherError::InvalidRequest(
            "repository path contains null byte".to_string(),
        ));
    }
    let mut clean_segments = Vec::new();
    for seg in trimmed.split('/') {
        if seg.is_empty() || seg == "." || seg == ".." {
            return Err(FetcherError::InvalidRequest(format!(
                "invalid path segment '{seg}' in '{raw}'"
            )));
        }
        clean_segments.push(seg);
    }
    Ok(clean_segments.join("/"))
}

fn validate_repo_relative_path(field: &str, raw: &str) -> Result<(), FetcherError> {
    normalize_repo_path(raw)
        .map(|_| ())
        .map_err(|_| FetcherError::InvalidRequest(format!("invalid '{field}': '{raw}'")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_ping_request_and_serializes_response() {
        let req = parse_request(r#"{"protocol":1,"op":"ping"}"#).expect("valid ping");
        assert_eq!(req, Request::Ping {});

        // Windows PowerShell 5.1 pipes UTF-8 with BOM by default; ensure it parses cleanly.
        let req_bom =
            parse_request("\u{FEFF}{\"protocol\":1,\"op\":\"ping\"}\r\n").expect("valid ping with BOM");
        assert_eq!(req_bom, Request::Ping {});

        let resp = Response::ok(
            "ping",
            ResponseData::Ping(PingData {
                fetcher_version: FETCHER_VERSION.to_string(),
                github_token_present: false,
            }),
        );
        let json = serde_json::to_string(&resp).unwrap();
        let v: serde_json::Value = serde_json::from_str(&json).unwrap();
        assert_eq!(v["protocol"], 1);
        assert_eq!(v["ok"], true);
        assert_eq!(v["op"], "ping");
        assert_eq!(v["data"]["fetcher_version"], "0.1.0");
        assert_eq!(v["data"]["github_token_present"], false);
        assert!(v["error"].is_null());
    }

    #[test]
    fn parses_fetch_registry_with_omitted_and_null_optional_fields() {
        let with_nulls = r#"{"protocol":1,"op":"fetch_registry","url":"https://example.com/registry.json","owner":null,"repo":null,"git_ref":null,"path":null,"dest_path":"/tmp/reg.json","etag":null}"#;
        let req = parse_request(with_nulls).expect("valid fetch_registry with nulls");
        match req {
            Request::FetchRegistry(r) => {
                assert_eq!(r.url.as_deref(), Some("https://example.com/registry.json"));
                assert_eq!(r.dest_path, "/tmp/reg.json");
                assert!(r.etag.is_none());
            }
            _ => panic!("expected FetchRegistry"),
        }

        let omitted = r#"{"protocol":1,"op":"fetch_registry","owner":"acme","repo":"hub","dest_path":"/tmp/reg.json"}"#;
        let req2 = parse_request(omitted).expect("valid fetch_registry with omitted fields");
        match req2 {
            Request::FetchRegistry(r) => {
                assert_eq!(r.owner.as_deref(), Some("acme"));
                assert_eq!(r.repo.as_deref(), Some("hub"));
                assert!(r.url.is_none());
                assert!(r.git_ref.is_none());
                assert!(r.path.is_none());
            }
            _ => panic!("expected FetchRegistry"),
        }
    }

    #[test]
    fn parses_fetch_file_and_fetch_repo_with_optional_fields_omitted() {
        let ff = r#"{"protocol":1,"op":"fetch_file","owner":"anomalyco","repo":"blood","path":"skills/blood/SKILL.md","dest_dir":"/tmp/out"}"#;
        let req = parse_request(ff).expect("valid fetch_file");
        match req {
            Request::FetchFile(r) => {
                assert_eq!(r.owner, "anomalyco");
                assert_eq!(r.repo, "blood");
                assert!(r.git_ref.is_none());
                assert_eq!(r.path, "skills/blood/SKILL.md");
                assert_eq!(r.dest_dir, "/tmp/out");
            }
            _ => panic!("expected FetchFile"),
        }

        let fr = r#"{"protocol":1,"op":"fetch_repo","owner":"anomalyco","repo":"blood","dest_dir":"/tmp/out"}"#;
        let req2 = parse_request(fr).expect("valid fetch_repo");
        match req2 {
            Request::FetchRepo(r) => {
                assert_eq!(r.owner, "anomalyco");
                assert!(r.git_ref.is_none());
                assert!(r.subpath.is_none());
            }
            _ => panic!("expected FetchRepo"),
        }
    }

    #[test]
    fn rejects_github_token_in_json() {
        let bad = r#"{"protocol":1,"op":"ping","github_token":"ghp_secret"}"#;
        let (op, err) = parse_request(bad).expect_err("must reject github_token in JSON");
        assert_eq!(op, "ping");
        assert_eq!(err.to_error_body().code, ErrorCode::InvalidRequest);
    }

    #[test]
    fn rejects_invalid_protocol_unknown_op_and_traversal_inputs() {
        let (op, err) = parse_request(r#"{"protocol":2,"op":"ping"}"#).unwrap_err();
        assert_eq!(op, "ping");
        assert_eq!(err.to_error_body().code, ErrorCode::InvalidRequest);

        let (op, err) = parse_request(r#"{"protocol":1,"op":"bogus"}"#).unwrap_err();
        assert_eq!(op, "bogus");
        assert_eq!(err.to_error_body().code, ErrorCode::InvalidRequest);

        let (op, err) = parse_request(
            r#"{"protocol":1,"op":"fetch_file","owner":"a","repo":"b","path":"../secret","dest_dir":"/tmp"}"#,
        )
        .unwrap_err();
        assert_eq!(op, "fetch_file");
        assert_eq!(err.to_error_body().code, ErrorCode::InvalidRequest);
    }

    #[test]
    fn serializes_error_and_artifact_responses_matching_contract() {
        let err_resp = Response::err(
            "fetch_file",
            FetcherError::NotFound {
                message: "not found".to_string(),
                http_status: Some(404),
            },
        );
        let v: serde_json::Value =
            serde_json::from_str(&serde_json::to_string(&err_resp).unwrap()).unwrap();
        assert_eq!(v["protocol"], 1);
        assert_eq!(v["ok"], false);
        assert_eq!(v["op"], "fetch_file");
        assert!(v["data"].is_null());
        assert_eq!(v["error"]["code"], "NOT_FOUND");
        assert_eq!(v["error"]["http_status"], 404);
        assert_eq!(v["error"]["retryable"], false);

        let art_resp = Response::ok(
            "fetch_repo",
            ResponseData::Artifact(FetchArtifactData {
                strategy: "tarball".to_string(),
                source_url: "https://codeload.github.com/a/b/tar.gz/refs/heads/main".to_string(),
                resolved_ref: "main".to_string(),
                dest_dir: "/tmp/out".to_string(),
                sha256: "deadbeef".to_string(),
                bytes_downloaded: 1024,
                file_count: 1,
                detected_kind: "skill".to_string(),
                entrypoint: "SKILL.md".to_string(),
                files: vec!["SKILL.md".to_string()],
            }),
        );
        let av: serde_json::Value =
            serde_json::from_str(&serde_json::to_string(&art_resp).unwrap()).unwrap();
        assert_eq!(av["protocol"], 1);
        assert_eq!(av["ok"], true);
        assert_eq!(av["op"], "fetch_repo");
        assert_eq!(av["data"]["strategy"], "tarball");
        assert_eq!(av["data"]["detected_kind"], "skill");
        assert_eq!(av["data"]["entrypoint"], "SKILL.md");
        assert!(av["error"].is_null());
    }
}
