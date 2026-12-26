use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Once;
use std::time::Duration;

use reqwest::header::{
    HeaderMap, HeaderValue, ACCEPT, AUTHORIZATION, CONTENT_TYPE, ETAG, IF_NONE_MATCH, RETRY_AFTER,
};
use reqwest::{Client, Response as HttpResponse, StatusCode, Url};

use crate::archive::{extract_tarball_safe, validate_dest_filename};
use crate::detect::{detect_artifact, detect_single_file, sha256_bytes};
use crate::protocol::{
    non_empty, normalize_repo_path, ChatCompletionData, ChatCompletionRequest, FetchArtifactData,
    FetchFileRequest, FetchRegistryData, FetchRegistryRequest, FetchRepoRequest, FetcherError,
    PingData, ProbeRouterData, ProbeRouterRequest, Request, Response, ResponseData,
    FETCHER_VERSION,
};
use crate::router::{
    build_bearer_header, build_chat_completion_payload, build_chat_completions_url,
    build_probe_candidates, map_router_error_status, normalize_base_url,
    parse_chat_completion_response, parse_models_response, resolve_api_key,
};

const USER_AGENT: &str = concat!("sweat-fetcher/", env!("CARGO_PKG_VERSION"));
static INIT_CRYPTO: Once = Once::new();

fn ensure_rustls_provider() {
    INIT_CRYPTO.call_once(|| {
        let _ = rustls_rustcrypto::provider().install_default();
    });
}

pub struct FetcherClient {
    http: Client,
    github_token: Option<String>,
}

impl FetcherClient {
    pub fn from_env() -> Result<Self, FetcherError> {
        let token = std::env::var("GITHUB_TOKEN")
            .ok()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());
        Self::new(token)
    }

    pub fn new(github_token: Option<String>) -> Result<Self, FetcherError> {
        ensure_rustls_provider();
        let http = Client::builder()
            .user_agent(USER_AGENT)
            .connect_timeout(Duration::from_secs(15))
            .timeout(Duration::from_secs(120))
            .build()
            .map_err(|e| FetcherError::NetworkError(format!("failed to initialize HTTP client: {e}")))?;

        Ok(Self { http, github_token })
    }

    pub fn github_token_present(&self) -> bool {
        self.github_token.is_some()
    }

    pub async fn execute(&self, request: Request) -> Response<ResponseData> {
        let op = request.op_name().to_string();
        let result = match request {
            Request::Ping {} => Ok(ResponseData::Ping(PingData {
                fetcher_version: FETCHER_VERSION.to_string(),
                github_token_present: self.github_token_present(),
            })),
            Request::FetchRegistry(req) => self
                .fetch_registry(&req)
                .await
                .map(ResponseData::Registry),
            Request::FetchFile(req) => self.fetch_file(&req).await.map(ResponseData::Artifact),
            Request::FetchRepo(req) => self.fetch_repo(&req).await.map(ResponseData::Artifact),
            Request::ProbeRouter(req) => self
                .probe_router(&req)
                .await
                .map(ResponseData::ProbeRouter),
            Request::ChatCompletion(req) => self
                .chat_completion(&req)
                .await
                .map(ResponseData::ChatCompletion),
        };

        match result {
            Ok(data) => Response::ok(op, data),
            Err(err) => Response::err(op, err),
        }
    }

    pub async fn fetch_registry(
        &self,
        req: &FetchRegistryRequest,
    ) -> Result<FetchRegistryData, FetcherError> {
        let etag_in = non_empty(&req.etag);
        let dest_path = resolve_local_path(req.dest_path.trim());

        let (source_url, resp) = if let Some(explicit_url) = non_empty(&req.url) {
            let r = self.get_with_optional_etag(explicit_url, etag_in).await?;
            (explicit_url.to_string(), r)
        } else {
            let owner = non_empty(&req.owner).unwrap();
            let repo = non_empty(&req.repo).unwrap();
            let path = match non_empty(&req.path) {
                Some(p) => normalize_repo_path(p)?,
                None => "registry.json".to_string(),
            };
            let refs = candidate_refs(non_empty(&req.git_ref));
            let mut last_not_found: Option<FetcherError> = None;
            let mut found: Option<(String, HttpResponse)> = None;

            for git_ref in refs {
                let url = build_raw_github_url(owner, repo, &git_ref, &path)?;
                let r = self.get_with_optional_etag(&url, etag_in).await?;
                if r.status() == StatusCode::NOT_FOUND {
                    last_not_found = Some(self.map_error_status(&url, r).await);
                    continue;
                }
                found = Some((url, r));
                break;
            }

            match found {
                Some(pair) => pair,
                None => {
                    return Err(last_not_found.unwrap_or(FetcherError::NotFound {
                        message: "registry not found".to_string(),
                        http_status: Some(404),
                    }));
                }
            }
        };

        let status = resp.status();
        let response_etag = extract_etag(resp.headers());

        if status == StatusCode::NOT_MODIFIED {
            // Do NOT rewrite dest_path on HTTP 304.
            let (sha256, bytes) = match fs::read(&dest_path) {
                Ok(existing) => (sha256_bytes(&existing), existing.len() as u64),
                Err(_) => (String::new(), 0),
            };
            return Ok(FetchRegistryData {
                source_url,
                dest_path: req.dest_path.trim().to_string(),
                not_modified: true,
                etag: response_etag.or_else(|| etag_in.map(str::to_string)),
                sha256,
                bytes,
            });
        }

        if !status.is_success() {
            return Err(self.map_error_status(&source_url, resp).await);
        }

        let body = resp
            .bytes()
            .await
            .map_err(|e| FetcherError::NetworkError(format!("failed reading response body: {e}")))?;

        write_file_atomic(&dest_path, &body)?;
        let sha256 = sha256_bytes(&body);

        Ok(FetchRegistryData {
            source_url,
            dest_path: req.dest_path.trim().to_string(),
            not_modified: false,
            etag: response_etag,
            sha256,
            bytes: body.len() as u64,
        })
    }

    pub async fn fetch_file(
        &self,
        req: &FetchFileRequest,
    ) -> Result<FetchArtifactData, FetcherError> {
        let owner = req.owner.trim();
        let repo = req.repo.trim();
        let norm_path = normalize_repo_path(&req.path)?;
        let filename = norm_path
            .rsplit('/')
            .next()
            .ok_or_else(|| FetcherError::InvalidRequest("invalid file path".to_string()))?;
        validate_dest_filename(filename)?;

        let refs = candidate_refs(non_empty(&req.git_ref));
        let mut last_not_found: Option<FetcherError> = None;
        let mut resolved: Option<(String, String, HttpResponse)> = None;

        for git_ref in refs {
            let url = build_raw_github_url(owner, repo, &git_ref, &norm_path)?;
            let resp = self.get_with_optional_etag(&url, None).await?;
            if resp.status() == StatusCode::NOT_FOUND {
                last_not_found = Some(self.map_error_status(&url, resp).await);
                continue;
            }
            resolved = Some((git_ref, url, resp));
            break;
        }

        let (resolved_ref, source_url, resp) = match resolved {
            Some(triple) => triple,
            None => {
                return Err(last_not_found.unwrap_or(FetcherError::NotFound {
                    message: format!("file '{norm_path}' not found in {owner}/{repo}"),
                    http_status: Some(404),
                }));
            }
        };

        if !resp.status().is_success() {
            return Err(self.map_error_status(&source_url, resp).await);
        }

        let body = resp
            .bytes()
            .await
            .map_err(|e| FetcherError::NetworkError(format!("failed reading file body: {e}")))?;

        let dest_dir = resolve_local_path(req.dest_dir.trim());
        fs::create_dir_all(&dest_dir)?;
        let out_file = dest_dir.join(filename);
        write_file_atomic(&out_file, &body)?;

        let sha256 = sha256_bytes(&body);
        let (detected_kind, entrypoint) = detect_single_file(filename);

        Ok(FetchArtifactData {
            strategy: "raw".to_string(),
            source_url,
            resolved_ref,
            dest_dir: req.dest_dir.trim().to_string(),
            sha256,
            bytes_downloaded: body.len() as u64,
            file_count: 1,
            detected_kind,
            entrypoint,
            files: vec![filename.to_string()],
        })
    }

    pub async fn fetch_repo(
        &self,
        req: &FetchRepoRequest,
    ) -> Result<FetchArtifactData, FetcherError> {
        let owner = req.owner.trim();
        let repo = req.repo.trim();
        let explicit_ref = non_empty(&req.git_ref);
        let subpath = non_empty(&req.subpath);

        // Build ordered (resolved_ref, codeload_url) candidates:
        // - If git_ref specified: try /tar.gz/refs/heads/{ref}, fallback to /tar.gz/{ref} (tags/SHAs).
        // - If git_ref omitted/empty: try main, then master via /tar.gz/refs/heads/{ref}.
        let mut candidates: Vec<(String, String)> = Vec::new();
        if let Some(git_ref) = explicit_ref {
            if git_ref.starts_with("refs/") {
                candidates.push((
                    git_ref.to_string(),
                    build_codeload_direct_url(owner, repo, git_ref)?,
                ));
            } else {
                candidates.push((
                    git_ref.to_string(),
                    build_codeload_head_url(owner, repo, git_ref)?,
                ));
                candidates.push((
                    git_ref.to_string(),
                    build_codeload_direct_url(owner, repo, git_ref)?,
                ));
            }
        } else {
            candidates.push((
                "main".to_string(),
                build_codeload_head_url(owner, repo, "main")?,
            ));
            candidates.push((
                "master".to_string(),
                build_codeload_head_url(owner, repo, "master")?,
            ));
        }

        let mut last_not_found: Option<FetcherError> = None;
        let mut resolved: Option<(String, String, HttpResponse)> = None;

        for (ref_name, url) in candidates {
            let resp = self.get_with_optional_etag(&url, None).await?;
            if resp.status() == StatusCode::NOT_FOUND {
                last_not_found = Some(self.map_error_status(&url, resp).await);
                continue;
            }
            resolved = Some((ref_name, url, resp));
            break;
        }

        let (resolved_ref, source_url, resp) = match resolved {
            Some(triple) => triple,
            None => {
                return Err(last_not_found.unwrap_or(FetcherError::NotFound {
                    message: format!("repository tarball not found for {owner}/{repo}"),
                    http_status: Some(404),
                }));
            }
        };

        if !resp.status().is_success() {
            return Err(self.map_error_status(&source_url, resp).await);
        }

        let tarball_bytes = resp
            .bytes()
            .await
            .map_err(|e| FetcherError::NetworkError(format!("failed downloading tarball: {e}")))?;
        let bytes_downloaded = tarball_bytes.len() as u64;

        let dest_dir = resolve_local_path(req.dest_dir.trim());
        let extracted = extract_tarball_safe(&tarball_bytes, subpath, &dest_dir)?;
        let (detected_kind, entrypoint) = detect_artifact(&extracted.files);
        let file_count = extracted.files.len();

        Ok(FetchArtifactData {
            strategy: "tarball".to_string(),
            source_url,
            resolved_ref,
            dest_dir: req.dest_dir.trim().to_string(),
            sha256: extracted.sha256,
            bytes_downloaded,
            file_count,
            detected_kind,
            entrypoint,
            files: extracted.files,
        })
    }

    pub async fn probe_router(
        &self,
        req: &ProbeRouterRequest,
    ) -> Result<ProbeRouterData, FetcherError> {
        let base_url = normalize_base_url(&req.base_url);
        let api_key_env = non_empty(&req.api_key_env);
        let api_key = resolve_api_key(api_key_env);
        let auth_header = match (&api_key, api_key_env) {
            (Some(secret), Some(env_name)) => Some(build_bearer_header(secret, env_name)?),
            _ => None,
        };

        let candidates = build_probe_candidates(&base_url);
        let mut first_auth_err: Option<FetcherError> = None;
        let mut first_overloaded_err: Option<FetcherError> = None;
        let mut last_err: Option<FetcherError> = None;

        for candidate in candidates {
            let mut req_builder = self
                .http
                .get(&candidate)
                .header(ACCEPT, "application/json")
                .timeout(Duration::from_secs(15));

            // Security: ONLY attach router key from api_key_env; NEVER attach GITHUB_TOKEN.
            if let Some(ref auth_val) = auth_header {
                req_builder = req_builder.header(AUTHORIZATION, auth_val.clone());
            }

            let resp = req_builder
                .send()
                .await
                .map_err(|e| FetcherError::NetworkError(format!("probe request failed: {e}")))?;

            let status = resp.status();
            let code = status.as_u16();

            if status.is_success() {
                let body = resp.bytes().await.map_err(|e| {
                    FetcherError::NetworkError(format!("failed reading probe response body: {e}"))
                })?;

                if let Some((provider_format, models)) = parse_models_response(&body, &candidate) {
                    let model_count = models.len();
                    return Ok(ProbeRouterData {
                        base_url,
                        endpoint_used: candidate,
                        provider_format,
                        model_count,
                        models,
                    });
                }

                last_err = Some(FetcherError::HttpError {
                    message: format!(
                        "endpoint {candidate} returned HTTP {code} with unrecognized models payload"
                    ),
                    http_status: code,
                    retryable: false,
                });
                continue;
            }

            let mapped =
                map_router_error_status(&candidate, resp, api_key_env, api_key.is_some()).await;

            match code {
                401 | 402 | 429 | 529 => return Err(mapped),
                403 => {
                    if matches!(mapped, FetcherError::RateLimited { .. }) {
                        return Err(mapped);
                    }
                    if first_auth_err.is_none() {
                        first_auth_err = Some(mapped);
                    }
                }
                503 => {
                    if first_overloaded_err.is_none() {
                        first_overloaded_err = Some(mapped);
                    }
                }
                _ => {
                    last_err = Some(mapped);
                }
            }
        }

        Err(first_auth_err
            .or(first_overloaded_err)
            .or(last_err)
            .unwrap_or_else(|| FetcherError::NotFound {
                message: format!("no supported models metadata endpoint found at {base_url}"),
                http_status: Some(404),
            }))
    }

    pub async fn chat_completion(
        &self,
        req: &ChatCompletionRequest,
    ) -> Result<ChatCompletionData, FetcherError> {
        let url = build_chat_completions_url(&req.base_url);
        let api_key_env = non_empty(&req.api_key_env);
        let api_key = resolve_api_key(api_key_env);
        let auth_header = match (&api_key, api_key_env) {
            (Some(secret), Some(env_name)) => Some(build_bearer_header(secret, env_name)?),
            _ => None,
        };

        let payload = build_chat_completion_payload(req);
        let body_bytes = serde_json::to_vec(&payload).map_err(|e| {
            FetcherError::InvalidRequest(format!("failed serializing chat completion payload: {e}"))
        })?;

        let mut req_builder = self
            .http
            .post(&url)
            .header(CONTENT_TYPE, "application/json")
            .header(ACCEPT, "application/json")
            .body(body_bytes);

        // Security: ONLY attach router key from api_key_env; NEVER attach GITHUB_TOKEN.
        if let Some(auth_val) = auth_header {
            req_builder = req_builder.header(AUTHORIZATION, auth_val);
        }

        let resp = req_builder.send().await.map_err(|e| {
            FetcherError::NetworkError(format!("chat completion request failed: {e}"))
        })?;

        if !resp.status().is_success() {
            return Err(
                map_router_error_status(&url, resp, api_key_env, api_key.is_some()).await,
            );
        }

        let resp_bytes = resp.bytes().await.map_err(|e| {
            FetcherError::NetworkError(format!("failed reading chat completion response body: {e}"))
        })?;

        parse_chat_completion_response(&resp_bytes, &req.model)
    }

    async fn get_with_optional_etag(
        &self,
        url: &str,
        etag: Option<&str>,
    ) -> Result<HttpResponse, FetcherError> {
        let parsed = Url::parse(url)
            .map_err(|e| FetcherError::InvalidRequest(format!("invalid URL '{url}': {e}")))?;

        let mut req_builder = self.http.get(parsed.clone());

        if let Some(tag) = etag {
            let val = HeaderValue::from_str(tag).map_err(|e| {
                FetcherError::InvalidRequest(format!("invalid etag header value: {e}"))
            })?;
            req_builder = req_builder.header(IF_NONE_MATCH, val);
        }

        // Security: only attach GITHUB_TOKEN on GitHub-owned hosts.
        if is_github_host(&parsed) {
            if let Some(ref token) = self.github_token {
                let mut auth_val = HeaderValue::from_str(&format!("Bearer {token}"))
                    .map_err(|_| FetcherError::InvalidRequest("invalid GITHUB_TOKEN characters".to_string()))?;
                auth_val.set_sensitive(true);
                req_builder = req_builder.header(AUTHORIZATION, auth_val);
            }
        }

        req_builder
            .send()
            .await
            .map_err(|e| FetcherError::NetworkError(format!("HTTP request failed: {e}")))
    }

    async fn map_error_status(&self, url: &str, resp: HttpResponse) -> FetcherError {
        let status = resp.status();
        let code = status.as_u16();
        let headers = resp.headers().clone();

        let rate_limited_header = headers
            .get("x-ratelimit-remaining")
            .and_then(|v| v.to_str().ok())
            .is_some_and(|v| v.trim() == "0")
            || headers.contains_key(RETRY_AFTER);

        let body_snippet = resp
            .text()
            .await
            .ok()
            .map(|t| t.trim().chars().take(200).collect::<String>())
            .unwrap_or_default();

        match status {
            StatusCode::NOT_FOUND => {
                let hint = if !self.github_token_present() {
                    " (if private repository, set GITHUB_TOKEN)"
                } else {
                    ""
                };
                FetcherError::NotFound {
                    message: format!("HTTP 404 Not Found for {url}{hint}"),
                    http_status: Some(404),
                }
            }
            StatusCode::UNAUTHORIZED => FetcherError::AuthRequired {
                message: format!("HTTP 401 Unauthorized for {url}; check GITHUB_TOKEN"),
                http_status: Some(401),
            },
            StatusCode::TOO_MANY_REQUESTS => FetcherError::RateLimited {
                message: format!("HTTP 429 Too Many Requests for {url}"),
                http_status: Some(429),
            },
            StatusCode::FORBIDDEN => {
                if rate_limited_header || body_snippet.to_ascii_lowercase().contains("rate limit") {
                    FetcherError::RateLimited {
                        message: format!("HTTP 403 rate limited for {url}"),
                        http_status: Some(403),
                    }
                } else {
                    FetcherError::AuthRequired {
                        message: format!(
                            "HTTP 403 Forbidden for {url}; check repository access or GITHUB_TOKEN"
                        ),
                        http_status: Some(403),
                    }
                }
            }
            _ => {
                let retryable = status.is_server_error() || status == StatusCode::REQUEST_TIMEOUT;
                let suffix = if body_snippet.is_empty() {
                    String::new()
                } else {
                    format!(": {body_snippet}")
                };
                FetcherError::HttpError {
                    message: format!("HTTP {code} for {url}{suffix}"),
                    http_status: code,
                    retryable,
                }
            }
        }
    }
}

/// Normalizes a destination path for the host OS.
/// On Windows, transparently translates WSL `/mnt/<drive>/...` paths to `<DRIVE>:/...`
/// so a WSL Blood binary invoking `sweat-fetcher.exe` works seamlessly.
pub fn resolve_local_path(raw: &str) -> PathBuf {
    #[cfg(windows)]
    {
        if let Some(converted) = convert_wsl_mnt_path(raw) {
            return PathBuf::from(converted);
        }
    }
    PathBuf::from(raw)
}

#[cfg(any(windows, test))]
fn convert_wsl_mnt_path(raw: &str) -> Option<String> {
    let rest = raw.strip_prefix("/mnt/")?;
    let mut chars = rest.chars();
    let drive = chars.next()?;
    if !drive.is_ascii_alphabetic() {
        return None;
    }
    match chars.next() {
        Some('/') => Some(format!("{}:/{}", drive.to_ascii_uppercase(), chars.as_str())),
        None => Some(format!("{}:/", drive.to_ascii_uppercase())),
        _ => None,
    }
}

fn candidate_refs(explicit: Option<&str>) -> Vec<String> {
    match explicit {
        Some(r) => vec![r.to_string()],
        None => vec!["main".to_string(), "master".to_string()],
    }
}

fn is_github_host(url: &Url) -> bool {
    let Some(host) = url.host_str() else {
        return false;
    };
    let h = host.to_ascii_lowercase();
    h == "github.com"
        || h == "raw.githubusercontent.com"
        || h == "codeload.github.com"
        || h == "api.github.com"
        || h.ends_with(".github.com")
        || h.ends_with(".githubusercontent.com")
}

fn build_raw_github_url(
    owner: &str,
    repo: &str,
    git_ref: &str,
    norm_path: &str,
) -> Result<String, FetcherError> {
    let mut url = Url::parse("https://raw.githubusercontent.com")
        .map_err(|e| FetcherError::InvalidRequest(e.to_string()))?;
    {
        let mut segs = url
            .path_segments_mut()
            .map_err(|_| FetcherError::InvalidRequest("failed to build raw GitHub URL".to_string()))?;
        segs.push(owner);
        segs.push(repo);
        for part in git_ref.split('/').filter(|s| !s.is_empty()) {
            segs.push(part);
        }
        for part in norm_path.split('/').filter(|s| !s.is_empty()) {
            segs.push(part);
        }
    }
    Ok(url.into())
}

fn build_codeload_head_url(
    owner: &str,
    repo: &str,
    git_ref: &str,
) -> Result<String, FetcherError> {
    let mut url = Url::parse("https://codeload.github.com")
        .map_err(|e| FetcherError::InvalidRequest(e.to_string()))?;
    {
        let mut segs = url
            .path_segments_mut()
            .map_err(|_| FetcherError::InvalidRequest("failed to build codeload URL".to_string()))?;
        segs.push(owner);
        segs.push(repo);
        segs.push("tar.gz");
        segs.push("refs");
        segs.push("heads");
        for part in git_ref.split('/').filter(|s| !s.is_empty()) {
            segs.push(part);
        }
    }
    Ok(url.into())
}

fn build_codeload_direct_url(
    owner: &str,
    repo: &str,
    git_ref: &str,
) -> Result<String, FetcherError> {
    let mut url = Url::parse("https://codeload.github.com")
        .map_err(|e| FetcherError::InvalidRequest(e.to_string()))?;
    {
        let mut segs = url
            .path_segments_mut()
            .map_err(|_| FetcherError::InvalidRequest("failed to build codeload URL".to_string()))?;
        segs.push(owner);
        segs.push(repo);
        segs.push("tar.gz");
        for part in git_ref.split('/').filter(|s| !s.is_empty()) {
            segs.push(part);
        }
    }
    Ok(url.into())
}

fn extract_etag(headers: &HeaderMap) -> Option<String> {
    headers
        .get(ETAG)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

fn write_file_atomic(dest: &Path, data: &[u8]) -> Result<(), FetcherError> {
    if let Some(parent) = dest.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)?;
        }
    }
    let tmp_name = format!(
        ".{}.tmp.{}",
        dest.file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("sweat"),
        std::process::id()
    );
    let tmp_path = dest.with_file_name(tmp_name);
    fs::write(&tmp_path, data)?;
    if let Err(rename_err) = fs::rename(&tmp_path, dest) {
        // Fallback if cross-device or target locked: clean temp and write directly.
        let _ = fs::remove_file(&tmp_path);
        fs::write(dest, data).map_err(|_| FetcherError::IoError(rename_err.to_string()))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use std::sync::atomic::{AtomicU64, Ordering};
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    static TMP_ID: AtomicU64 = AtomicU64::new(0);

    fn temp_path(name: &str) -> PathBuf {
        let id = TMP_ID.fetch_add(1, Ordering::Relaxed);
        std::env::temp_dir().join(format!(
            "sweat_fetcher_client_test_{}_{}_{}",
            std::process::id(),
            id,
            name
        ))
    }

    #[test]
    fn converts_wsl_mnt_paths_cleanly() {
        assert_eq!(
            convert_wsl_mnt_path("/mnt/c/Users/mateu/Sweat").as_deref(),
            Some("C:/Users/mateu/Sweat")
        );
        assert_eq!(convert_wsl_mnt_path("/mnt/d").as_deref(), Some("D:/"));
        assert_eq!(convert_wsl_mnt_path("/mnt/custom/path"), None);
        assert_eq!(convert_wsl_mnt_path("relative/dir"), None);
        assert_eq!(convert_wsl_mnt_path("C:/Users/mateu"), None);
    }

    #[test]
    fn url_builders_and_github_host_guard() {
        assert_eq!(
            build_raw_github_url("anomalyco", "blood", "dev", "skills/blood/SKILL.md").unwrap(),
            "https://raw.githubusercontent.com/anomalyco/blood/dev/skills/blood/SKILL.md"
        );
        assert_eq!(
            build_codeload_head_url("anomalyco", "blood", "dev").unwrap(),
            "https://codeload.github.com/anomalyco/blood/tar.gz/refs/heads/dev"
        );
        assert_eq!(
            build_codeload_direct_url("anomalyco", "blood", "v0.0.23").unwrap(),
            "https://codeload.github.com/anomalyco/blood/tar.gz/v0.0.23"
        );

        assert!(is_github_host(&Url::parse("https://raw.githubusercontent.com/a/b").unwrap()));
        assert!(is_github_host(&Url::parse("https://codeload.github.com/a/b").unwrap()));
        assert!(!is_github_host(&Url::parse("https://evil.example.com/a/b").unwrap()));
        assert!(!is_github_host(&Url::parse("http://127.0.0.1:8080/registry.json").unwrap()));
    }

    #[tokio::test]
    async fn fetch_registry_supports_etag_304_and_never_leaks_github_token() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            // Request 1: expect no Authorization header, return 200 + ETag
            let (mut sock1, _) = listener.accept().await.unwrap();
            let mut buf = vec![0u8; 4096];
            let n = sock1.read(&mut buf).await.unwrap();
            let req1 = String::from_utf8_lossy(&buf[..n]).to_string();
            assert!(
                !req1.to_ascii_lowercase().contains("authorization:"),
                "GITHUB_TOKEN must not be sent to non-GitHub hosts!"
            );
            let body = r#"{"schema_version":1,"items":[]}"#;
            let resp1 = format!(
                "HTTP/1.1 200 OK\r\nETag: \"v1-abc\"\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                body.len(),
                body
            );
            sock1.write_all(resp1.as_bytes()).await.unwrap();
            drop(sock1);

            // Request 2: expect If-None-Match: "v1-abc", return 304
            let (mut sock2, _) = listener.accept().await.unwrap();
            let mut buf2 = vec![0u8; 4096];
            let n2 = sock2.read(&mut buf2).await.unwrap();
            let req2 = String::from_utf8_lossy(&buf2[..n2]).to_string();
            assert!(
                req2.to_ascii_lowercase().contains("if-none-match: \"v1-abc\""),
                "expected If-None-Match header, got:\n{req2}"
            );
            let resp2 = "HTTP/1.1 304 Not Modified\r\nETag: \"v1-abc\"\r\nConnection: close\r\n\r\n";
            sock2.write_all(resp2.as_bytes()).await.unwrap();
        });

        let client = FetcherClient::new(Some("ghp_should_not_leak".to_string())).unwrap();
        let dest = temp_path("registry.json");
        let _ = fs::remove_file(&dest);

        let r1 = client
            .fetch_registry(&FetchRegistryRequest {
                url: Some(format!("http://{addr}/registry.json")),
                dest_path: dest.to_string_lossy().into_owned(),
                ..Default::default()
            })
            .await
            .expect("first fetch should succeed");

        assert!(!r1.not_modified);
        assert_eq!(r1.etag.as_deref(), Some("\"v1-abc\""));
        assert_eq!(r1.bytes, r#"{"schema_version":1,"items":[]}"#.len() as u64);
        assert_eq!(r1.sha256, sha256_bytes(br#"{"schema_version":1,"items":[]}"#));

        // Modify file locally with sentinel to prove HTTP 304 does NOT rewrite the file!
        fs::write(&dest, b"sentinel-untouched").unwrap();

        let r2 = client
            .fetch_registry(&FetchRegistryRequest {
                url: Some(format!("http://{addr}/registry.json")),
                dest_path: dest.to_string_lossy().into_owned(),
                etag: r1.etag.clone(),
                ..Default::default()
            })
            .await
            .expect("304 fetch should succeed");

        assert!(r2.not_modified);
        assert_eq!(r2.etag.as_deref(), Some("\"v1-abc\""));
        assert_eq!(fs::read_to_string(&dest).unwrap(), "sentinel-untouched");

        let _ = fs::remove_file(&dest);
        server.await.unwrap();
    }

    #[tokio::test]
    async fn maps_rate_limit_429_to_retryable_rate_limited_error() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            let (mut sock, _) = listener.accept().await.unwrap();
            let mut buf = vec![0u8; 2048];
            let _ = sock.read(&mut buf).await;
            let resp = "HTTP/1.1 429 Too Many Requests\r\nRetry-After: 60\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
            sock.write_all(resp.as_bytes()).await.unwrap();
        });

        let client = FetcherClient::new(None).unwrap();
        let dest = temp_path("rate_limited.json");
        let err = client
            .fetch_registry(&FetchRegistryRequest {
                url: Some(format!("http://{addr}/registry.json")),
                dest_path: dest.to_string_lossy().into_owned(),
                ..Default::default()
            })
            .await
            .unwrap_err();

        let body = err.to_error_body();
        assert_eq!(body.code, crate::protocol::ErrorCode::RateLimited);
        assert_eq!(body.http_status, Some(429));
        assert!(body.retryable);

        server.await.unwrap();
    }

    async fn read_full_http_request(sock: &mut tokio::net::TcpStream) -> (String, String) {
        let mut buf = Vec::new();
        let mut tmp = [0u8; 4096];
        let mut header_end = None;
        let mut content_len = 0usize;

        loop {
            let n = sock.read(&mut tmp).await.unwrap();
            if n == 0 {
                break;
            }
            buf.extend_from_slice(&tmp[..n]);

            if header_end.is_none() {
                if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                    header_end = Some(pos + 4);
                    let headers_str = String::from_utf8_lossy(&buf[..pos]);
                    for line in headers_str.lines() {
                        if let Some((name, val)) = line.split_once(':') {
                            if name.trim().eq_ignore_ascii_case("content-length") {
                                content_len = val.trim().parse().unwrap_or(0);
                            }
                        }
                    }
                }
            }

            if let Some(end) = header_end {
                if buf.len() >= end + content_len {
                    break;
                }
            }
        }

        let end = header_end.unwrap_or(buf.len());
        let headers = String::from_utf8_lossy(&buf[..end]).to_string();
        let body = String::from_utf8_lossy(&buf[end..]).to_string();
        (headers, body)
    }

    #[tokio::test]
    async fn probe_router_openai_v1_models_uses_env_key_and_never_leaks_github_token() {
        let env_key = "SWEAT_TEST_PROBE_OPENAI_KEY";
        std::env::set_var(env_key, "router-secret-token-123");

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            let (mut sock, _) = listener.accept().await.unwrap();
            let (headers, _) = read_full_http_request(&mut sock).await;
            let first_line = headers.lines().next().unwrap_or("");
            assert!(
                first_line.starts_with("GET /v1/models "),
                "expected GET /v1/models, got: {first_line}"
            );
            assert!(
                headers.contains("authorization: Bearer router-secret-token-123")
                    || headers.contains("Authorization: Bearer router-secret-token-123"),
                "expected Bearer token from api_key_env, got:\n{headers}"
            );
            assert!(
                !headers.contains("ghp_must_never_leak"),
                "GITHUB_TOKEN must never be sent to router!"
            );

            let body = r#"{"object":"list","data":[{"id":"deepseek/deepseek-chat"},{"id":"gpt-4o"}]}"#;
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                body.len(),
                body
            );
            sock.write_all(resp.as_bytes()).await.unwrap();
        });

        let client = FetcherClient::new(Some("ghp_must_never_leak".to_string())).unwrap();
        let data = client
            .probe_router(&ProbeRouterRequest {
                base_url: format!("http://{addr}/"),
                api_key_env: Some(env_key.to_string()),
            })
            .await
            .expect("probe_router should succeed");

        std::env::remove_var(env_key);
        server.await.unwrap();

        assert_eq!(data.base_url, format!("http://{addr}"));
        assert_eq!(data.endpoint_used, format!("http://{addr}/v1/models"));
        assert_eq!(data.provider_format, "openai");
        assert_eq!(data.model_count, 2);
        assert_eq!(data.models, vec!["deepseek/deepseek-chat", "gpt-4o"]);
    }

    #[tokio::test]
    async fn probe_router_falls_back_through_candidates_to_ollama_api_tags() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            let mut visited = Vec::new();
            for _ in 0..4 {
                let (mut sock, _) = listener.accept().await.unwrap();
                let (headers, _) = read_full_http_request(&mut sock).await;
                let path = headers
                    .lines()
                    .next()
                    .and_then(|l| l.split_whitespace().nth(1))
                    .unwrap_or("")
                    .to_string();
                visited.push(path.clone());

                if path == "/api/tags" {
                    let body = r#"{"models":[{"name":"qwen2.5-coder:14b"},{"name":"llama3.2:latest"}]}"#;
                    let resp = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        body.len(),
                        body
                    );
                    sock.write_all(resp.as_bytes()).await.unwrap();
                } else {
                    let resp = "HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found";
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
            }
            visited
        });

        let client = FetcherClient::new(None).unwrap();
        let data = client
            .probe_router(&ProbeRouterRequest {
                base_url: format!("http://{addr}"),
                api_key_env: None,
            })
            .await
            .expect("probe_router should fall back to /api/tags");

        let visited = server.await.unwrap();
        assert_eq!(
            visited,
            vec!["/v1/models", "/models", "/api/v1/models", "/api/tags"]
        );
        assert_eq!(data.endpoint_used, format!("http://{addr}/api/tags"));
        assert_eq!(data.provider_format, "ollama");
        assert_eq!(data.model_count, 2);
        assert_eq!(data.models, vec!["qwen2.5-coder:14b", "llama3.2:latest"]);
    }

    #[tokio::test]
    async fn probe_router_skips_html_200_and_parses_bare_array_fallback() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            // 1. /v1/models returns 200 HTML catch-all page -> should fall through
            let (mut sock1, _) = listener.accept().await.unwrap();
            let (h1, _) = read_full_http_request(&mut sock1).await;
            assert!(h1.starts_with("GET /v1/models "));
            let html = "<!doctype html><html><body>SPA</body></html>";
            let r1 = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                html.len(),
                html
            );
            sock1.write_all(r1.as_bytes()).await.unwrap();
            drop(sock1);

            // 2. /models returns bare JSON string array
            let (mut sock2, _) = listener.accept().await.unwrap();
            let (h2, _) = read_full_http_request(&mut sock2).await;
            assert!(h2.starts_with("GET /models "));
            let arr = r#"["custom-alpha","custom-beta"]"#;
            let r2 = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                arr.len(),
                arr
            );
            sock2.write_all(r2.as_bytes()).await.unwrap();
        });

        let client = FetcherClient::new(None).unwrap();
        let data = client
            .probe_router(&ProbeRouterRequest {
                base_url: format!("http://{addr}/v1"),
                api_key_env: None,
            })
            .await
            .expect("probe_router should fall through HTML 200 to /models");

        server.await.unwrap();
        assert_eq!(data.endpoint_used, format!("http://{addr}/models"));
        assert_eq!(data.provider_format, "openai");
        assert_eq!(data.model_count, 2);
        assert_eq!(data.models, vec!["custom-alpha", "custom-beta"]);
    }

    #[tokio::test]
    async fn chat_completion_succeeds_with_system_prompt_and_env_auth() {
        let env_key = "SWEAT_TEST_CHAT_COMPLETION_KEY";
        std::env::set_var(env_key, "chat-secret-999");

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            let (mut sock, _) = listener.accept().await.unwrap();
            let (headers, body) = read_full_http_request(&mut sock).await;
            assert!(
                headers.starts_with("POST /v1/chat/completions "),
                "expected POST /v1/chat/completions, got:\n{headers}"
            );
            assert!(
                headers.contains("authorization: Bearer chat-secret-999")
                    || headers.contains("Authorization: Bearer chat-secret-999"),
                "expected Bearer token header"
            );

            let req_json: serde_json::Value = serde_json::from_str(&body).unwrap();
            assert_eq!(req_json["model"], "deepseek/deepseek-chat");
            assert_eq!(req_json["stream"], false);
            assert_eq!(req_json["max_tokens"], 256);
            assert_eq!(req_json["temperature"], 0.3);
            assert_eq!(req_json["messages"][0]["role"], "system");
            assert_eq!(req_json["messages"][0]["content"], "You are a Rust expert.");
            assert_eq!(req_json["messages"][1]["role"], "user");
            assert_eq!(req_json["messages"][1]["content"], "Explain ownership briefly.");

            let resp_body = r#"{"id":"cmpl-1","model":"deepseek/deepseek-chat","choices":[{"index":0,"message":{"role":"assistant","content":"Ownership ensures memory safety."},"finish_reason":"stop"}],"usage":{"prompt_tokens":18,"completion_tokens":6,"total_tokens":24}}"#;
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                resp_body.len(),
                resp_body
            );
            sock.write_all(resp.as_bytes()).await.unwrap();
        });

        let client = FetcherClient::new(None).unwrap();
        let data = client
            .chat_completion(&ChatCompletionRequest {
                base_url: format!("http://{addr}"),
                api_key_env: Some(env_key.to_string()),
                model: "deepseek/deepseek-chat".to_string(),
                system_prompt: Some("You are a Rust expert.".to_string()),
                prompt: "Explain ownership briefly.".to_string(),
                max_tokens: Some(256),
                temperature: Some(0.3),
            })
            .await
            .expect("chat_completion should succeed");

        std::env::remove_var(env_key);
        server.await.unwrap();

        assert_eq!(data.model, "deepseek/deepseek-chat");
        assert_eq!(data.content, "Ownership ensures memory safety.");
        assert_eq!(data.finish_reason, "stop");
        assert_eq!(data.prompt_tokens, 18);
        assert_eq!(data.completion_tokens, 6);
        assert_eq!(data.total_tokens, 24);
    }

    #[tokio::test]
    async fn chat_completion_with_v1_base_url_and_no_auth_targets_v1_chat_completions() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            let (mut sock, _) = listener.accept().await.unwrap();
            let (headers, body) = read_full_http_request(&mut sock).await;
            assert!(
                headers.starts_with("POST /v1/chat/completions "),
                "must not duplicate /v1 in path, got:\n{headers}"
            );
            assert!(
                !headers.to_ascii_lowercase().contains("authorization:"),
                "local Ollama call without api_key_env must not send Authorization"
            );
            let req_json: serde_json::Value = serde_json::from_str(&body).unwrap();
            assert_eq!(req_json["messages"].as_array().unwrap().len(), 1);
            assert!(req_json.get("max_tokens").is_none());
            assert!(req_json.get("temperature").is_none());

            let resp_body = r#"{"model":"qwen2.5-coder:14b","choices":[{"message":{"role":"assistant","content":"ok"},"finish_reason":"stop"}],"usage":{"prompt_tokens":5,"completion_tokens":1,"total_tokens":6}}"#;
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                resp_body.len(),
                resp_body
            );
            sock.write_all(resp.as_bytes()).await.unwrap();
        });

        let client = FetcherClient::new(Some("ghp_unused".to_string())).unwrap();
        let data = client
            .chat_completion(&ChatCompletionRequest {
                base_url: format!("http://{addr}/v1"),
                api_key_env: None,
                model: "qwen2.5-coder:14b".to_string(),
                system_prompt: None,
                prompt: "ping".to_string(),
                max_tokens: None,
                temperature: None,
            })
            .await
            .expect("Ollama chat_completion should succeed");

        server.await.unwrap();
        assert_eq!(data.model, "qwen2.5-coder:14b");
        assert_eq!(data.content, "ok");
        assert_eq!(data.total_tokens, 6);
    }

    #[tokio::test]
    async fn chat_completion_maps_429_402_529_503_for_auto_failover() {
        use crate::protocol::ErrorCode;

        let cases = [
            (
                429u16,
                "Too Many Requests",
                r#"{"error":{"message":"rate limit exceeded"}}"#,
                ErrorCode::RateLimited,
                true,
            ),
            (
                402u16,
                "Payment Required",
                r#"{"error":{"message":"insufficient credits"}}"#,
                ErrorCode::PaymentRequired,
                true,
            ),
            (
                529u16,
                "Overloaded",
                r#"{"error":{"message":"engine overloaded"}}"#,
                ErrorCode::Overloaded,
                true,
            ),
            (
                503u16,
                "Service Unavailable",
                r#"{"error":{"message":"upstream busy"}}"#,
                ErrorCode::Overloaded,
                true,
            ),
            (
                401u16,
                "Unauthorized",
                r#"{"error":{"message":"bad key"}}"#,
                ErrorCode::AuthRequired,
                false,
            ),
        ];

        for (status_code, reason, err_body, expected_code, expected_retryable) in cases {
            let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
            let addr = listener.local_addr().unwrap();
            let err_body_owned = err_body.to_string();

            let server = tokio::spawn(async move {
                let (mut sock, _) = listener.accept().await.unwrap();
                let _ = read_full_http_request(&mut sock).await;
                let resp = format!(
                    "HTTP/1.1 {status_code} {reason}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    err_body_owned.len(),
                    err_body_owned
                );
                sock.write_all(resp.as_bytes()).await.unwrap();
            });

            let client = FetcherClient::new(None).unwrap();
            let err = client
                .chat_completion(&ChatCompletionRequest {
                    base_url: format!("http://{addr}"),
                    api_key_env: Some("SWEAT_MISSING_TEST_KEY".to_string()),
                    model: "test-model".to_string(),
                    system_prompt: None,
                    prompt: "hello".to_string(),
                    max_tokens: None,
                    temperature: None,
                })
                .await
                .expect_err("non-2xx status must error");

            server.await.unwrap();

            let body = err.to_error_body();
            assert_eq!(body.code, expected_code, "status {status_code}");
            assert_eq!(body.http_status, Some(status_code));
            assert_eq!(body.retryable, expected_retryable, "status {status_code}");
        }
    }
}
