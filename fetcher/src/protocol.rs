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

#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
pub enum Request {
    Ping {},
    FetchRegistry(FetchRegistryRequest),
    FetchFile(FetchFileRequest),
    FetchRepo(FetchRepoRequest),
    ProbeRouter(ProbeRouterRequest),
    ChatCompletion(ChatCompletionRequest),
    GenerateImage(GenerateImageRequest),
    ReleaseCheck(ReleaseCheckRequest),
    SelfUpdate(SelfUpdateRequest),
}

impl Request {
    pub fn op_name(&self) -> &'static str {
        match self {
            Request::Ping {} => "ping",
            Request::FetchRegistry(_) => "fetch_registry",
            Request::FetchFile(_) => "fetch_file",
            Request::FetchRepo(_) => "fetch_repo",
            Request::ProbeRouter(_) => "probe_router",
            Request::ChatCompletion(_) => "chat_completion",
            Request::GenerateImage(_) => "generate_image",
            Request::ReleaseCheck(_) => "release_check",
            Request::SelfUpdate(_) => "self_update",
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

#[derive(Debug, Clone, Default, PartialEq, Eq, Deserialize)]
pub struct ProbeRouterRequest {
    #[serde(default)]
    pub base_url: String,
    #[serde(default)]
    pub api_key_env: Option<String>,
}

#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
pub struct ChatCompletionRequest {
    #[serde(default)]
    pub base_url: String,
    #[serde(default)]
    pub api_key_env: Option<String>,
    #[serde(default)]
    pub model: String,
    #[serde(default)]
    pub system_prompt: Option<String>,
    #[serde(default)]
    pub prompt: String,
    #[serde(default)]
    pub max_tokens: Option<u64>,
    #[serde(default)]
    pub temperature: Option<f64>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Deserialize)]
pub struct GenerateImageRequest {
    #[serde(default)]
    pub provider: String,
    #[serde(default)]
    pub base_url: Option<String>,
    #[serde(default)]
    pub model: String,
    #[serde(default)]
    pub api_key_env: Option<String>,
    #[serde(default)]
    pub prompt: String,
    #[serde(default)]
    pub aspect_ratio: Option<String>,
    #[serde(default)]
    pub output_path: String,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Deserialize)]
pub struct ReleaseCheckRequest {
    #[serde(default)]
    pub owner: Option<String>,
    #[serde(default)]
    pub repo: Option<String>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Deserialize)]
pub struct SelfUpdateRequest {
    #[serde(default)]
    pub owner: Option<String>,
    #[serde(default)]
    pub repo: Option<String>,
    #[serde(default)]
    pub install_dir: String,
    #[serde(default)]
    pub current_version: Option<String>,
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
    ProbeRouter(ProbeRouterData),
    ChatCompletion(ChatCompletionData),
    GenerateImage(GenerateImageData),
    ReleaseCheck(ReleaseCheckData),
    SelfUpdate(SelfUpdateData),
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

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ProbeRouterData {
    pub base_url: String,
    pub endpoint_used: String,
    pub provider_format: String,
    pub model_count: usize,
    pub models: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ChatCompletionData {
    pub model: String,
    pub content: String,
    pub finish_reason: String,
    pub prompt_tokens: u64,
    pub completion_tokens: u64,
    pub total_tokens: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct GenerateImageData {
    pub provider: String,
    pub model: String,
    pub output_path: String,
    pub mime_type: String,
    pub bytes: u64,
    pub sha256: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ReleaseCheckData {
    pub current_version: String,
    pub latest_version: String,
    pub available: bool,
    pub release_url: String,
    pub notes: String,
    pub asset_name: String,
    pub asset_url: String,
    pub size: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SelfUpdateData {
    pub previous_version: String,
    pub installed_version: String,
    pub install_dir: String,
    pub updated_binaries: Vec<String>,
    pub files_written: usize,
    pub sha256: String,
    pub restart_required: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ErrorCode {
    InvalidRequest,
    NotFound,
    AuthRequired,
    RateLimited,
    PaymentRequired,
    Overloaded,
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
    PaymentRequired {
        message: String,
        http_status: Option<u16>,
    },

    #[error("{message}")]
    Overloaded {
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
            FetcherError::PaymentRequired {
                message,
                http_status,
            } => ErrorBody {
                code: ErrorCode::PaymentRequired,
                message: message.clone(),
                http_status: *http_status,
                retryable: true,
            },
            FetcherError::Overloaded {
                message,
                http_status,
            } => ErrorBody {
                code: ErrorCode::Overloaded,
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

    // Security rule: NEVER accept raw secrets/tokens in JSON payloads.
    if let Some(err) = check_forbidden_secret_keys(&value) {
        return Err((op_name, err));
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
        Request::ProbeRouter(r) => {
            validate_http_base_url("base_url", &r.base_url)?;
            if let Some(env_name) = non_empty(&r.api_key_env) {
                validate_env_var_name("api_key_env", env_name)?;
            }
            Ok(())
        }
        Request::ChatCompletion(r) => {
            validate_http_base_url("base_url", &r.base_url)?;
            if let Some(env_name) = non_empty(&r.api_key_env) {
                validate_env_var_name("api_key_env", env_name)?;
            }
            if r.model.trim().is_empty() {
                return Err(FetcherError::InvalidRequest(
                    "chat_completion requires non-empty 'model'".to_string(),
                ));
            }
            if r.prompt.trim().is_empty() {
                return Err(FetcherError::InvalidRequest(
                    "chat_completion requires non-empty 'prompt'".to_string(),
                ));
            }
            if let Some(0) = r.max_tokens {
                return Err(FetcherError::InvalidRequest(
                    "chat_completion 'max_tokens' must be greater than 0".to_string(),
                ));
            }
            if let Some(temp) = r.temperature {
                if !temp.is_finite() || !(0.0..=2.0).contains(&temp) {
                    return Err(FetcherError::InvalidRequest(
                        "chat_completion 'temperature' must be a finite number between 0.0 and 2.0"
                            .to_string(),
                    ));
                }
            }
            Ok(())
        }
        Request::ReleaseCheck(r) => {
            if let Some(owner) = non_empty(&r.owner) {
                validate_github_ident("owner", owner)?;
            }
            if let Some(repo) = non_empty(&r.repo) {
                validate_github_ident("repo", repo)?;
            }
            Ok(())
        }
        Request::SelfUpdate(r) => {
            if let Some(owner) = non_empty(&r.owner) {
                validate_github_ident("owner", owner)?;
            }
            if let Some(repo) = non_empty(&r.repo) {
                validate_github_ident("repo", repo)?;
            }
            if r.install_dir.trim().is_empty() {
                return Err(FetcherError::InvalidRequest(
                    "self_update requires non-empty install_dir".to_string(),
                ));
            }
            Ok(())
        }
        Request::GenerateImage(r) => {
            crate::image::ImageProvider::parse(&r.provider)?;
            if let Some(base_url) = non_empty(&r.base_url) {
                validate_http_base_url("base_url", base_url)?;
            }
            validate_image_model(&r.model)?;
            if let Some(env_name) = non_empty(&r.api_key_env) {
                validate_env_var_name("api_key_env", env_name)?;
            }
            if r.prompt.trim().is_empty() {
                return Err(FetcherError::InvalidRequest(
                    "generate_image requires non-empty 'prompt'".to_string(),
                ));
            }
            validate_output_path("output_path", &r.output_path)?;
            Ok(())
        }
    }
}

fn check_forbidden_secret_keys(value: &serde_json::Value) -> Option<FetcherError> {
    match value {
        serde_json::Value::Object(map) => {
            for (key, val) in map {
                if key.eq_ignore_ascii_case("github_token") {
                    return Some(FetcherError::InvalidRequest(
                        "github_token must not be passed in JSON; use GITHUB_TOKEN env var"
                            .to_string(),
                    ));
                }
                if key.eq_ignore_ascii_case("api_key")
                    || key.eq_ignore_ascii_case("apikey")
                    || key.eq_ignore_ascii_case("api-key")
                    || key.eq_ignore_ascii_case("bearer_token")
                    || key.eq_ignore_ascii_case("authorization")
                    || key.eq_ignore_ascii_case("x-goog-api-key")
                    || key.eq_ignore_ascii_case("x_goog_api_key")
                    || key.eq_ignore_ascii_case("fal_key")
                    || key.eq_ignore_ascii_case("fal-key")
                {
                    return Some(FetcherError::InvalidRequest(format!(
                        "'{key}' must not be passed in JSON; pass the environment variable name via 'api_key_env'"
                    )));
                }
                if let Some(err) = check_forbidden_secret_keys(val) {
                    return Some(err);
                }
            }
            None
        }
        serde_json::Value::Array(items) => items.iter().find_map(check_forbidden_secret_keys),
        _ => None,
    }
}

pub fn validate_http_base_url(field: &str, raw: &str) -> Result<(), FetcherError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(FetcherError::InvalidRequest(format!(
            "missing or empty '{field}'"
        )));
    }
    let parsed = reqwest::Url::parse(trimmed)
        .map_err(|e| FetcherError::InvalidRequest(format!("invalid '{field}': {e}")))?;
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return Err(FetcherError::InvalidRequest(format!(
            "unsupported URL scheme '{}' in '{field}'; expected http or https",
            parsed.scheme()
        )));
    }
    if parsed.host_str().is_none() {
        return Err(FetcherError::InvalidRequest(format!(
            "invalid '{field}': missing host"
        )));
    }
    if parsed.password().is_some() {
        return Err(FetcherError::InvalidRequest(format!(
            "'{field}' must not contain embedded credentials; use 'api_key_env'"
        )));
    }
    Ok(())
}

pub fn validate_env_var_name(field: &str, raw: &str) -> Result<(), FetcherError> {
    let mut chars = raw.chars();
    let valid_first = chars
        .next()
        .is_some_and(|c| c.is_ascii_alphabetic() || c == '_');
    let valid_rest = chars.all(|c| c.is_ascii_alphanumeric() || c == '_');
    if !valid_first || !valid_rest {
        return Err(FetcherError::InvalidRequest(format!(
            "invalid environment variable name in '{field}'; pass an env var identifier (e.g. CUSTOM_ROUTER_KEY), not a raw secret"
        )));
    }
    Ok(())
}

pub fn validate_image_model(raw: &str) -> Result<(), FetcherError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(FetcherError::InvalidRequest(
            "generate_image requires non-empty 'model'".to_string(),
        ));
    }
    if trimmed.contains('\\')
        || trimmed.contains("..")
        || trimmed.contains('\0')
        || trimmed.contains('?')
        || trimmed.contains('#')
        || trimmed.chars().any(char::is_whitespace)
    {
        return Err(FetcherError::InvalidRequest(format!(
            "invalid 'model' identifier '{trimmed}'"
        )));
    }
    Ok(())
}

pub fn validate_output_path(field: &str, raw: &str) -> Result<(), FetcherError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(FetcherError::InvalidRequest(format!(
            "generate_image requires non-empty '{field}'"
        )));
    }
    if trimmed.contains('\0') {
        return Err(FetcherError::InvalidRequest(format!(
            "'{field}' contains null byte"
        )));
    }
    if trimmed.ends_with('/') || trimmed.ends_with('\\') {
        return Err(FetcherError::InvalidRequest(format!(
            "'{field}' must be a file path, not a directory"
        )));
    }
    for segment in trimmed.split(['/', '\\']) {
        if segment == ".." {
            return Err(FetcherError::InvalidRequest(format!(
                "'{field}' must not contain path traversal '..' components"
            )));
        }
    }
    let path = std::path::Path::new(trimmed);
    if path
        .components()
        .any(|c| matches!(c, std::path::Component::ParentDir))
    {
        return Err(FetcherError::InvalidRequest(format!(
            "'{field}' must not contain path traversal '..' components"
        )));
    }
    let file_name = trimmed
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or("");
    if file_name.is_empty() || file_name == "." || file_name == ".." || file_name.ends_with(':') {
        return Err(FetcherError::InvalidRequest(format!(
            "'{field}' must include a valid output filename"
        )));
    }
    Ok(())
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

    #[test]
    fn parses_probe_router_and_serializes_response() {
        let raw = r#"{"protocol":1,"op":"probe_router","base_url":"https://api.example.com","api_key_env":"CUSTOM_ROUTER_KEY"}"#;
        let req = parse_request(raw).expect("valid probe_router");
        match req {
            Request::ProbeRouter(r) => {
                assert_eq!(r.base_url, "https://api.example.com");
                assert_eq!(r.api_key_env.as_deref(), Some("CUSTOM_ROUTER_KEY"));
            }
            _ => panic!("expected ProbeRouter"),
        }

        // Omitted and null api_key_env should both parse cleanly (e.g. local Ollama).
        let raw_ollama = r#"{"protocol":1,"op":"probe_router","base_url":"http://localhost:11434","api_key_env":null}"#;
        let req2 = parse_request(raw_ollama).expect("valid probe_router without key");
        match req2 {
            Request::ProbeRouter(r) => {
                assert_eq!(r.base_url, "http://localhost:11434");
                assert!(r.api_key_env.is_none());
            }
            _ => panic!("expected ProbeRouter"),
        }

        let resp = Response::ok(
            "probe_router",
            ResponseData::ProbeRouter(ProbeRouterData {
                base_url: "https://api.example.com".to_string(),
                endpoint_used: "https://api.example.com/v1/models".to_string(),
                provider_format: "openai".to_string(),
                model_count: 2,
                models: vec!["gpt-4o".to_string(), "deepseek-chat".to_string()],
            }),
        );
        let v: serde_json::Value =
            serde_json::from_str(&serde_json::to_string(&resp).unwrap()).unwrap();
        assert_eq!(v["protocol"], 1);
        assert_eq!(v["ok"], true);
        assert_eq!(v["op"], "probe_router");
        assert_eq!(v["data"]["base_url"], "https://api.example.com");
        assert_eq!(v["data"]["endpoint_used"], "https://api.example.com/v1/models");
        assert_eq!(v["data"]["provider_format"], "openai");
        assert_eq!(v["data"]["model_count"], 2);
        assert_eq!(v["data"]["models"][0], "gpt-4o");
        assert!(v["error"].is_null());
    }

    #[test]
    fn parses_chat_completion_and_serializes_response() {
        let raw = r#"{"protocol":1,"op":"chat_completion","base_url":"http://localhost:11434/v1","api_key_env":null,"model":"qwen2.5-coder:14b","system_prompt":"You are concise.","prompt":"Say hi","max_tokens":null,"temperature":null}"#;
        let req = parse_request(raw).expect("valid chat_completion");
        match req {
            Request::ChatCompletion(r) => {
                assert_eq!(r.base_url, "http://localhost:11434/v1");
                assert!(r.api_key_env.is_none());
                assert_eq!(r.model, "qwen2.5-coder:14b");
                assert_eq!(r.system_prompt.as_deref(), Some("You are concise."));
                assert_eq!(r.prompt, "Say hi");
                assert!(r.max_tokens.is_none());
                assert!(r.temperature.is_none());
            }
            _ => panic!("expected ChatCompletion"),
        }

        let resp = Response::ok(
            "chat_completion",
            ResponseData::ChatCompletion(ChatCompletionData {
                model: "qwen2.5-coder:14b".to_string(),
                content: "Hi!".to_string(),
                finish_reason: "stop".to_string(),
                prompt_tokens: 10,
                completion_tokens: 2,
                total_tokens: 12,
            }),
        );
        let v: serde_json::Value =
            serde_json::from_str(&serde_json::to_string(&resp).unwrap()).unwrap();
        assert_eq!(v["protocol"], 1);
        assert_eq!(v["ok"], true);
        assert_eq!(v["op"], "chat_completion");
        assert_eq!(v["data"]["model"], "qwen2.5-coder:14b");
        assert_eq!(v["data"]["content"], "Hi!");
        assert_eq!(v["data"]["finish_reason"], "stop");
        assert_eq!(v["data"]["prompt_tokens"], 10);
        assert_eq!(v["data"]["completion_tokens"], 2);
        assert_eq!(v["data"]["total_tokens"], 12);
        assert!(v["error"].is_null());
    }

    #[test]
    fn rejects_raw_api_key_and_secrets_in_json() {
        let cases = [
            (
                "probe_router",
                r#"{"protocol":1,"op":"probe_router","base_url":"https://api.example.com","api_key":"sk-live-secret"}"#,
            ),
            (
                "probe_router",
                r#"{"protocol":1,"op":"probe_router","base_url":"https://api.example.com","API_KEY":"sk-live-secret"}"#,
            ),
            (
                "chat_completion",
                r#"{"protocol":1,"op":"chat_completion","base_url":"https://api.example.com","api_key":"sk-secret","model":"m","prompt":"hi"}"#,
            ),
            (
                "chat_completion",
                r#"{"protocol":1,"op":"chat_completion","base_url":"https://api.example.com","authorization":"Bearer sk-secret","model":"m","prompt":"hi"}"#,
            ),
            (
                "probe_router",
                r#"{"protocol":1,"op":"probe_router","base_url":"https://api.example.com","api_key_env":"sk-not-an-env-var"}"#,
            ),
            (
                "probe_router",
                r#"{"protocol":1,"op":"probe_router","base_url":"https://user:secret@api.example.com"}"#,
            ),
        ];

        for (expected_op, raw) in cases {
            let (op, err) = parse_request(raw).expect_err("must reject raw secret in JSON");
            assert_eq!(op, expected_op);
            let body = err.to_error_body();
            assert_eq!(body.code, ErrorCode::InvalidRequest);
            assert!(
                !body.message.contains("sk-live-secret") && !body.message.contains("sk-secret"),
                "error message must never echo secret values: {}",
                body.message
            );
        }
    }

    #[test]
    fn serializes_payment_required_and_overloaded_as_retryable() {
        let pay_resp = Response::err(
            "chat_completion",
            FetcherError::PaymentRequired {
                message: "HTTP 402 Payment Required".to_string(),
                http_status: Some(402),
            },
        );
        let pv: serde_json::Value =
            serde_json::from_str(&serde_json::to_string(&pay_resp).unwrap()).unwrap();
        assert_eq!(pv["error"]["code"], "PAYMENT_REQUIRED");
        assert_eq!(pv["error"]["http_status"], 402);
        assert_eq!(pv["error"]["retryable"], true);

        let ov_resp = Response::err(
            "chat_completion",
            FetcherError::Overloaded {
                message: "HTTP 529 Overloaded".to_string(),
                http_status: Some(529),
            },
        );
        let ov: serde_json::Value =
            serde_json::from_str(&serde_json::to_string(&ov_resp).unwrap()).unwrap();
        assert_eq!(ov["error"]["code"], "OVERLOADED");
        assert_eq!(ov["error"]["http_status"], 529);
        assert_eq!(ov["error"]["retryable"], true);
    }

    #[test]
    fn parses_generate_image_and_serializes_response() {
        let raw = r#"{
            "protocol": 1,
            "op": "generate_image",
            "provider": "gemini",
            "base_url": null,
            "model": "imagen-3.0-generate-002",
            "api_key_env": "GEMINI_API_KEY",
            "prompt": "Minimalist dark mode architecture diagram",
            "aspect_ratio": "16:9",
            "output_path": "C:/path/to/assets/images/diagram.png"
        }"#;
        let req = parse_request(raw).expect("valid generate_image request");
        match req {
            Request::GenerateImage(r) => {
                assert_eq!(r.provider, "gemini");
                assert!(r.base_url.is_none());
                assert_eq!(r.model, "imagen-3.0-generate-002");
                assert_eq!(r.api_key_env.as_deref(), Some("GEMINI_API_KEY"));
                assert_eq!(r.prompt, "Minimalist dark mode architecture diagram");
                assert_eq!(r.aspect_ratio.as_deref(), Some("16:9"));
                assert_eq!(r.output_path, "C:/path/to/assets/images/diagram.png");
            }
            _ => panic!("expected GenerateImage"),
        }

        // Allow filenames containing double dots when not a '..' traversal component.
        let benign_dots = r#"{"protocol":1,"op":"generate_image","provider":"fal-ai","model":"fal-ai/flux/schnell","api_key_env":"FAL_KEY","prompt":"Diagram","output_path":"/mnt/c/out/diagram..v2.png"}"#;
        assert!(parse_request(benign_dots).is_ok());

        let resp = Response::ok(
            "generate_image",
            ResponseData::GenerateImage(GenerateImageData {
                provider: "gemini".to_string(),
                model: "imagen-3.0-generate-002".to_string(),
                output_path: "C:/path/to/assets/images/diagram.png".to_string(),
                mime_type: "image/png".to_string(),
                bytes: 12345,
                sha256: "abc123".to_string(),
            }),
        );
        let v: serde_json::Value =
            serde_json::from_str(&serde_json::to_string(&resp).unwrap()).unwrap();
        assert_eq!(v["protocol"], 1);
        assert_eq!(v["ok"], true);
        assert_eq!(v["op"], "generate_image");
        assert_eq!(v["data"]["provider"], "gemini");
        assert_eq!(v["data"]["model"], "imagen-3.0-generate-002");
        assert_eq!(
            v["data"]["output_path"],
            "C:/path/to/assets/images/diagram.png"
        );
        assert_eq!(v["data"]["mime_type"], "image/png");
        assert_eq!(v["data"]["bytes"], 12345);
        assert_eq!(v["data"]["sha256"], "abc123");
        assert!(v["error"].is_null());
    }

    #[test]
    fn rejects_invalid_generate_image_inputs_and_inline_secrets() {
        let bad_cases = [
            // Inline secrets
            r#"{"protocol":1,"op":"generate_image","provider":"gemini","model":"imagen-3.0-generate-002","api_key":"AIza-secret","prompt":"x","output_path":"/tmp/a.png"}"#,
            r#"{"protocol":1,"op":"generate_image","provider":"openai","model":"dall-e-3","authorization":"Bearer sk-secret","prompt":"x","output_path":"/tmp/a.png"}"#,
            r#"{"protocol":1,"op":"generate_image","provider":"fal-ai","model":"fal-ai/flux/schnell","bearer_token":"fal-secret","prompt":"x","output_path":"/tmp/a.png"}"#,
            r#"{"protocol":1,"op":"generate_image","provider":"gemini","model":"imagen-3.0-generate-002","x-goog-api-key":"AIza-secret","prompt":"x","output_path":"/tmp/a.png"}"#,
            r#"{"protocol":1,"op":"generate_image","provider":"gemini","model":"imagen-3.0-generate-002","api_key_env":"AIza-not-an-env","prompt":"x","output_path":"/tmp/a.png"}"#,
            // Empty prompt / output_path / model
            r#"{"protocol":1,"op":"generate_image","provider":"gemini","model":"imagen-3.0-generate-002","prompt":"   ","output_path":"/tmp/a.png"}"#,
            r#"{"protocol":1,"op":"generate_image","provider":"gemini","model":"imagen-3.0-generate-002","prompt":"hello","output_path":""}"#,
            r#"{"protocol":1,"op":"generate_image","provider":"gemini","model":"","prompt":"hello","output_path":"/tmp/a.png"}"#,
            // Path traversal in output_path (both / and \)
            r#"{"protocol":1,"op":"generate_image","provider":"gemini","model":"imagen-3.0-generate-002","prompt":"hello","output_path":"../escape.png"}"#,
            r#"{"protocol":1,"op":"generate_image","provider":"gemini","model":"imagen-3.0-generate-002","prompt":"hello","output_path":"C:/safe/../escape.png"}"#,
            r#"{"protocol":1,"op":"generate_image","provider":"gemini","model":"imagen-3.0-generate-002","prompt":"hello","output_path":"C:\\safe\\..\\escape.png"}"#,
            r#"{"protocol":1,"op":"generate_image","provider":"gemini","model":"imagen-3.0-generate-002","prompt":"hello","output_path":"/mnt/c/dir/"}"#,
            // Unknown provider
            r#"{"protocol":1,"op":"generate_image","provider":"midjourney","model":"v6","prompt":"hello","output_path":"/tmp/a.png"}"#,
        ];

        for raw in bad_cases {
            let (op, err) = parse_request(raw).expect_err(&format!("must reject: {raw}"));
            assert_eq!(op, "generate_image");
            let body = err.to_error_body();
            assert_eq!(body.code, ErrorCode::InvalidRequest, "case: {raw}");
            assert!(
                !body.message.contains("AIza-secret")
                    && !body.message.contains("sk-secret")
                    && !body.message.contains("fal-secret"),
                "secret must never be echoed in error: {}",
                body.message
            );
        }
    }
}
