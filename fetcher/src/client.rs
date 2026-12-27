use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Once;
use std::time::Duration;

use reqwest::header::{
    HeaderMap, HeaderValue, ACCEPT, AUTHORIZATION, CONTENT_TYPE, ETAG, IF_NONE_MATCH, RETRY_AFTER,
};
use reqwest::{Client, Response as HttpResponse, StatusCode, Url};

use crate::archive::{extract_tarball_safe, validate_dest_filename};
use crate::detect::{detect_artifact, detect_single_file, sha256_bytes};
use crate::image::{
    build_fal_key_header, build_google_api_key_header, build_image_endpoint_url,
    build_image_request_payload, normalize_image_mime, parse_image_response, sniff_image_mime,
    ImageProvider, ParsedImageOutcome,
};
use crate::protocol::{
    non_empty, normalize_repo_path, validate_image_model, validate_output_path, ChatCompletionData,
    ChatCompletionRequest, FetchArtifactData, FetchFileRequest, FetchRegistryData,
    FetchRegistryRequest, FetchRepoRequest, FetcherError, GenerateImageData, GenerateImageRequest,
    PingData, ProbeRouterData, ProbeRouterRequest, Request, Response, ResponseData, FETCHER_VERSION,
};
use crate::router::{
    build_bearer_header, build_chat_completion_payload, build_chat_completions_url,
    build_probe_candidates, map_router_error_status, normalize_base_url,
    parse_chat_completion_response, parse_models_response, resolve_api_key,
};

const USER_AGENT: &str = concat!("sweat-fetcher/", env!("CARGO_PKG_VERSION"));
static INIT_CRYPTO: Once = Once::new();
static ATOMIC_WRITE_SEQ: AtomicU64 = AtomicU64::new(0);

fn ensure_rustls_provider() {
    INIT_CRYPTO.call_once(|| {
        let _ = rustls_rustcrypto::provider().install_default();
    });
}

pub struct FetcherClient {
    pub(crate) http: Client,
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
            Request::GenerateImage(req) => self
                .generate_image(&req)
                .await
                .map(ResponseData::GenerateImage),
            Request::ReleaseCheck(req) => crate::selfupdate::release_check(self, &req, crate::protocol::FETCHER_VERSION)
                .await
                .map(ResponseData::ReleaseCheck),
            Request::SelfUpdate(req) => crate::selfupdate::self_update(self, &req)
                .await
                .map(ResponseData::SelfUpdate),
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
            let mut candidates = Vec::new();
            for git_ref in candidate_refs(non_empty(&req.git_ref)) {
                let url = build_raw_github_url(owner, repo, &git_ref, &path)?;
                candidates.push((git_ref, url));
            }
            let (_, url, r) = self
                .get_first_found(candidates, etag_in, "registry not found")
                .await?;
            (url, r)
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

        let mut candidates = Vec::new();
        for git_ref in candidate_refs(non_empty(&req.git_ref)) {
            let url = build_raw_github_url(owner, repo, &git_ref, &norm_path)?;
            candidates.push((git_ref, url));
        }

        let (resolved_ref, source_url, resp) = self
            .get_first_found(
                candidates,
                None,
                &format!("file '{norm_path}' not found in {owner}/{repo}"),
            )
            .await?;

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
        // - If git_ref omitted/empty: try main, master, then dev via /tar.gz/refs/heads/{ref}.
        let candidates = build_repo_candidates(owner, repo, explicit_ref)?;
        let (resolved_ref, source_url, resp) = self
            .get_first_found(
                candidates,
                None,
                &format!("repository tarball not found for {owner}/{repo}"),
            )
            .await?;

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

    pub async fn generate_image(
        &self,
        req: &GenerateImageRequest,
    ) -> Result<GenerateImageData, FetcherError> {
        let provider = ImageProvider::parse(&req.provider)?;
        validate_image_model(&req.model)?;
        if req.prompt.trim().is_empty() {
            return Err(FetcherError::InvalidRequest(
                "generate_image requires non-empty 'prompt'".to_string(),
            ));
        }
        validate_output_path("output_path", &req.output_path)?;

        let url = build_image_endpoint_url(provider, non_empty(&req.base_url), &req.model);
        let api_key_env = non_empty(&req.api_key_env);
        let api_key = resolve_api_key(api_key_env);

        let payload = build_image_request_payload(provider, req);
        let body_bytes = serde_json::to_vec(&payload).map_err(|e| {
            FetcherError::InvalidRequest(format!("failed serializing image request payload: {e}"))
        })?;

        let mut req_builder = self
            .http
            .post(&url)
            .header(CONTENT_TYPE, "application/json")
            .header(ACCEPT, "application/json")
            .body(body_bytes);

        // Security: ONLY attach provider key from api_key_env; NEVER attach GITHUB_TOKEN.
        if let (Some(secret), Some(env_name)) = (&api_key, api_key_env) {
            match provider {
                ImageProvider::Gemini => {
                    let val = build_google_api_key_header(secret, env_name)?;
                    req_builder = req_builder.header("x-goog-api-key", val);
                }
                ImageProvider::OpenAi => {
                    let val = build_bearer_header(secret, env_name)?;
                    req_builder = req_builder.header(AUTHORIZATION, val);
                }
                ImageProvider::FalAi => {
                    let val = build_fal_key_header(secret, env_name)?;
                    req_builder = req_builder.header(AUTHORIZATION, val);
                }
            }
        }

        let resp = req_builder.send().await.map_err(|e| {
            FetcherError::NetworkError(format!("image generation request failed: {e}"))
        })?;

        if !resp.status().is_success() {
            return Err(
                map_router_error_status(&url, resp, api_key_env, api_key.is_some()).await,
            );
        }

        let resp_bytes = resp.bytes().await.map_err(|e| {
            FetcherError::NetworkError(format!(
                "failed reading image generation response body: {e}"
            ))
        })?;

        let (image_bytes, mime_type) = match parse_image_response(provider, &resp_bytes)? {
            ParsedImageOutcome::Bytes { bytes, mime_type } => (bytes, mime_type),
            ParsedImageOutcome::DownloadUrl {
                url: download_url,
                hinted_mime,
            } => {
                self.download_generated_image(&download_url, hinted_mime)
                    .await?
            }
        };

        let dest_path = resolve_local_path(req.output_path.trim());
        write_file_atomic(&dest_path, &image_bytes)?;
        let sha256 = sha256_bytes(&image_bytes);

        Ok(GenerateImageData {
            provider: provider.as_str().to_string(),
            model: req.model.trim().to_string(),
            output_path: req.output_path.trim().to_string(),
            mime_type,
            bytes: image_bytes.len() as u64,
            sha256,
        })
    }

    async fn download_generated_image(
        &self,
        url: &str,
        hinted_mime: Option<String>,
    ) -> Result<(Vec<u8>, String), FetcherError> {
        let parsed = Url::parse(url).map_err(|e| FetcherError::HttpError {
            message: format!("invalid generated image URL '{url}': {e}"),
            http_status: 200,
            retryable: false,
        })?;
        if parsed.scheme() != "http" && parsed.scheme() != "https" {
            return Err(FetcherError::HttpError {
                message: format!(
                    "unsupported generated image URL scheme '{}'; expected http or https",
                    parsed.scheme()
                ),
                http_status: 200,
                retryable: false,
            });
        }

        // Security: NEVER send provider API keys or GITHUB_TOKEN to external image CDN URLs.
        let resp = self.http.get(parsed).send().await.map_err(|e| {
            FetcherError::NetworkError(format!("failed downloading generated image: {e}"))
        })?;

        if !resp.status().is_success() {
            return Err(map_router_error_status(url, resp, None, false).await);
        }

        let header_mime = resp
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .and_then(normalize_image_mime);

        let bytes = resp
            .bytes()
            .await
            .map_err(|e| {
                FetcherError::NetworkError(format!("failed reading generated image bytes: {e}"))
            })?
            .to_vec();

        if bytes.is_empty() {
            return Err(FetcherError::HttpError {
                message: format!("downloaded generated image from {url} was empty"),
                http_status: 200,
                retryable: false,
            });
        }

        let mime_type = hinted_mime
            .or(header_mime)
            .or_else(|| sniff_image_mime(&bytes).map(str::to_string))
            .unwrap_or_else(|| "image/png".to_string());

        Ok((bytes, mime_type))
    }

    async fn get_first_found(
        &self,
        candidates: Vec<(String, String)>,
        etag: Option<&str>,
        not_found_fallback: &str,
    ) -> Result<(String, String, HttpResponse), FetcherError> {
        let mut last_not_found: Option<FetcherError> = None;
        for (ref_name, url) in candidates {
            let resp = self.get_with_optional_etag(&url, etag).await?;
            if resp.status() == StatusCode::NOT_FOUND {
                last_not_found = Some(self.map_error_status(&url, resp).await);
                continue;
            }
            return Ok((ref_name, url, resp));
        }
        Err(last_not_found.unwrap_or(FetcherError::NotFound {
            message: not_found_fallback.to_string(),
            http_status: Some(404),
        }))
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

    /// GETs an absolute URL with the shared client (used by self-update; never attaches the GitHub token to non-GitHub hosts).
    pub(crate) async fn http_get(
        &self,
        url: &str,
        accept: Option<&str>,
    ) -> Result<HttpResponse, FetcherError> {
        let parsed = Url::parse(url)
            .map_err(|e| FetcherError::InvalidRequest(format!("invalid URL '{url}': {e}")))?;
        if parsed.scheme() != "http" && parsed.scheme() != "https" {
            return Err(FetcherError::InvalidRequest(format!(
                "unsupported URL scheme '{}'; expected http or https",
                parsed.scheme()
            )));
        }
        let mut req_builder = self.http.get(parsed.clone());
        if let Some(a) = accept {
            if let Ok(val) = HeaderValue::from_str(a) {
                req_builder = req_builder.header(ACCEPT, val);
            }
        }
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

    pub(crate) async fn map_error_status(&self, url: &str, resp: HttpResponse) -> FetcherError {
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
        None => vec!["main".to_string(), "master".to_string(), "dev".to_string()],
    }
}

fn build_repo_candidates(
    owner: &str,
    repo: &str,
    explicit_ref: Option<&str>,
) -> Result<Vec<(String, String)>, FetcherError> {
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
        for default_ref in candidate_refs(None) {
            let url = build_codeload_head_url(owner, repo, &default_ref)?;
            candidates.push((default_ref, url));
        }
    }
    Ok(candidates)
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
    let seq = ATOMIC_WRITE_SEQ.fetch_add(1, Ordering::Relaxed);
    let tmp_name = format!(
        ".{}.tmp.{}.{}",
        dest.file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("sweat"),
        std::process::id(),
        seq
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

    fn encode_b64_fixture(data: &[u8]) -> String {
        const TABLE: &[u8; 64] =
            b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut out = String::new();
        for chunk in data.chunks(3) {
            let b0 = chunk[0];
            let b1 = if chunk.len() > 1 { chunk[1] } else { 0 };
            let b2 = if chunk.len() > 2 { chunk[2] } else { 0 };
            out.push(TABLE[(b0 >> 2) as usize] as char);
            out.push(TABLE[(((b0 & 0x03) << 4) | (b1 >> 4)) as usize] as char);
            if chunk.len() > 1 {
                out.push(TABLE[(((b1 & 0x0F) << 2) | (b2 >> 6)) as usize] as char);
            } else {
                out.push('=');
            }
            if chunk.len() > 2 {
                out.push(TABLE[(b2 & 0x3F) as usize] as char);
            } else {
                out.push('=');
            }
        }
        out
    }

    #[tokio::test]
    async fn generate_image_gemini_base64_predict_writes_atomic_file() {
        let env_key = "SWEAT_TEST_GEMINI_IMAGE_KEY";
        std::env::set_var(env_key, "gemini-secret-xyz");

        let png_bytes: Vec<u8> = vec![
            0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, b'I', b'H',
            b'D', b'R', 1, 2, 3, 4,
        ];
        let b64 = encode_b64_fixture(&png_bytes);

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            let (mut sock, _) = listener.accept().await.unwrap();
            let (headers, body) = read_full_http_request(&mut sock).await;
            assert!(
                headers.starts_with("POST /v1beta/models/imagen-3.0-generate-002:predict "),
                "unexpected gemini request line:\n{headers}"
            );
            assert!(
                headers
                    .to_ascii_lowercase()
                    .contains("x-goog-api-key: gemini-secret-xyz"),
                "expected x-goog-api-key header, got:\n{headers}"
            );
            assert!(
                !headers.contains("ghp_never_leak_img"),
                "GITHUB_TOKEN must never be sent to Gemini"
            );

            let req_json: serde_json::Value = serde_json::from_str(&body).unwrap();
            assert_eq!(
                req_json["instances"][0]["prompt"],
                "Minimalist dark mode architecture diagram"
            );
            assert_eq!(req_json["parameters"]["sampleCount"], 1);
            assert_eq!(req_json["parameters"]["aspectRatio"], "16:9");

            let resp_body = format!(
                r#"{{"predictions":[{{"bytesBase64Encoded":"{b64}","mimeType":"image/png"}}]}}"#
            );
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                resp_body.len(),
                resp_body
            );
            sock.write_all(resp.as_bytes()).await.unwrap();
        });

        let out_dir = temp_path("gemini_out_dir");
        let out_file = out_dir.join("nested").join("diagram.png");
        let _ = fs::remove_dir_all(&out_dir);

        let client = FetcherClient::new(Some("ghp_never_leak_img".to_string())).unwrap();
        let data = client
            .generate_image(&GenerateImageRequest {
                provider: "gemini".to_string(),
                base_url: Some(format!("http://{addr}")),
                model: "imagen-3.0-generate-002".to_string(),
                api_key_env: Some(env_key.to_string()),
                prompt: "Minimalist dark mode architecture diagram".to_string(),
                aspect_ratio: Some("16:9".to_string()),
                output_path: out_file.to_string_lossy().into_owned(),
            })
            .await
            .expect("gemini generate_image should succeed");

        std::env::remove_var(env_key);
        server.await.unwrap();

        assert_eq!(data.provider, "gemini");
        assert_eq!(data.model, "imagen-3.0-generate-002");
        assert_eq!(data.mime_type, "image/png");
        assert_eq!(data.bytes, png_bytes.len() as u64);
        assert_eq!(data.sha256, sha256_bytes(&png_bytes));
        assert_eq!(fs::read(&out_file).unwrap(), png_bytes);

        let _ = fs::remove_dir_all(&out_dir);
    }

    #[tokio::test]
    async fn generate_image_openai_b64_json_and_url_download_fallback() {
        let env_key = "SWEAT_TEST_OPENAI_IMAGE_KEY";
        std::env::set_var(env_key, "openai-img-secret-42");

        let png_bytes = b"\x89PNG\r\n\x1a\nOPENAI_B64_IMAGE".to_vec();
        let b64 = encode_b64_fixture(&png_bytes);
        let jpg_bytes = vec![0xFF, 0xD8, 0xFF, 0xE0, b'J', b'F', b'I', b'F', 9, 8, 7];
        let jpg_for_server = jpg_bytes.clone();

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            // 1. OpenAI b64_json response
            let (mut sock1, _) = listener.accept().await.unwrap();
            let (h1, body1) = read_full_http_request(&mut sock1).await;
            assert!(
                h1.starts_with("POST /v1/images/generations "),
                "expected POST /v1/images/generations, got:\n{h1}"
            );
            assert!(h1
                .to_ascii_lowercase()
                .contains("authorization: bearer openai-img-secret-42"));
            let req1: serde_json::Value = serde_json::from_str(&body1).unwrap();
            assert_eq!(req1["model"], "dall-e-3");
            assert_eq!(req1["n"], 1);
            assert_eq!(req1["size"], "1792x1024");
            assert_eq!(req1["response_format"], "b64_json");

            let resp1_body = format!(r#"{{"data":[{{"b64_json":"{b64}"}}]}}"#);
            let resp1 = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                resp1_body.len(),
                resp1_body
            );
            sock1.write_all(resp1.as_bytes()).await.unwrap();
            drop(sock1);

            // 2. OpenAI URL fallback response (base_url ends in /v1 -> must not duplicate /v1)
            let (mut sock2, _) = listener.accept().await.unwrap();
            let (h2, body2) = read_full_http_request(&mut sock2).await;
            assert!(
                h2.starts_with("POST /v1/images/generations "),
                "must not duplicate /v1, got:\n{h2}"
            );
            let req2: serde_json::Value = serde_json::from_str(&body2).unwrap();
            assert_eq!(req2["size"], "1024x1792");
            let resp2_body = format!(r#"{{"data":[{{"url":"http://{addr}/cdn/photo.jpg"}}]}}"#);
            let resp2 = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                resp2_body.len(),
                resp2_body
            );
            sock2.write_all(resp2.as_bytes()).await.unwrap();
            drop(sock2);

            // 3. CDN GET download -> must NOT leak Authorization header!
            let (mut sock3, _) = listener.accept().await.unwrap();
            let (h3, _) = read_full_http_request(&mut sock3).await;
            assert!(h3.starts_with("GET /cdn/photo.jpg "));
            assert!(
                !h3.to_ascii_lowercase().contains("authorization:"),
                "API key must never be sent to image download CDN URL"
            );
            let mut resp3 = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: image/jpeg\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                jpg_for_server.len()
            )
            .into_bytes();
            resp3.extend_from_slice(&jpg_for_server);
            sock3.write_all(&resp3).await.unwrap();
        });

        let out_dir = temp_path("openai_out_dir");
        let _ = fs::remove_dir_all(&out_dir);
        let b64_file = out_dir.join("b64.png");
        let url_file = out_dir.join("url.jpg");

        let client = FetcherClient::new(None).unwrap();
        let r1 = client
            .generate_image(&GenerateImageRequest {
                provider: "openai".to_string(),
                base_url: Some(format!("http://{addr}")),
                model: "dall-e-3".to_string(),
                api_key_env: Some(env_key.to_string()),
                prompt: "Geometric crimson icon".to_string(),
                aspect_ratio: Some("16:9".to_string()),
                output_path: b64_file.to_string_lossy().into_owned(),
            })
            .await
            .expect("openai b64_json should succeed");

        assert_eq!(r1.provider, "openai");
        assert_eq!(r1.mime_type, "image/png");
        assert_eq!(r1.bytes, png_bytes.len() as u64);
        assert_eq!(r1.sha256, sha256_bytes(&png_bytes));
        assert_eq!(fs::read(&b64_file).unwrap(), png_bytes);

        let r2 = client
            .generate_image(&GenerateImageRequest {
                provider: "openai".to_string(),
                base_url: Some(format!("http://{addr}/v1")),
                model: "dall-e-3".to_string(),
                api_key_env: Some(env_key.to_string()),
                prompt: "Vertical poster".to_string(),
                aspect_ratio: Some("9:16".to_string()),
                output_path: url_file.to_string_lossy().into_owned(),
            })
            .await
            .expect("openai URL fallback should succeed");

        std::env::remove_var(env_key);
        server.await.unwrap();

        assert_eq!(r2.provider, "openai");
        assert_eq!(r2.mime_type, "image/jpeg");
        assert_eq!(r2.bytes, jpg_bytes.len() as u64);
        assert_eq!(r2.sha256, sha256_bytes(&jpg_bytes));
        assert_eq!(fs::read(&url_file).unwrap(), jpg_bytes);

        let _ = fs::remove_dir_all(&out_dir);
    }

    #[tokio::test]
    async fn generate_image_fal_ai_url_download_and_data_uri() {
        let env_key = "SWEAT_TEST_FAL_IMAGE_KEY";
        std::env::set_var(env_key, "fal-key-secret-77");

        let png_bytes = b"\x89PNG\r\n\x1a\nFAL_CDN_IMAGE".to_vec();
        let png_for_server = png_bytes.clone();
        let webp_bytes = b"RIFF\x10\x00\x00\x00WEBP_DATA_URI".to_vec();
        let webp_b64 = encode_b64_fixture(&webp_bytes);

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            // 1. fal-ai URL response
            let (mut sock1, _) = listener.accept().await.unwrap();
            let (h1, body1) = read_full_http_request(&mut sock1).await;
            assert!(
                h1.starts_with("POST /fal-ai/flux/schnell "),
                "expected POST /fal-ai/flux/schnell, got:\n{h1}"
            );
            assert!(h1
                .to_ascii_lowercase()
                .contains("authorization: key fal-key-secret-77"));
            let req1: serde_json::Value = serde_json::from_str(&body1).unwrap();
            assert_eq!(req1["prompt"], "Dark terminal wallpaper");
            assert_eq!(req1["image_size"], "landscape_16_9");
            assert_eq!(req1["num_images"], 1);

            let resp1_body = format!(
                r#"{{"images":[{{"url":"http://{addr}/fal-media/out.png","content_type":"image/png"}}]}}"#
            );
            let resp1 = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                resp1_body.len(),
                resp1_body
            );
            sock1.write_all(resp1.as_bytes()).await.unwrap();
            drop(sock1);

            // 2. fal-ai CDN download -> must NOT send Authorization: Key
            let (mut sock2, _) = listener.accept().await.unwrap();
            let (h2, _) = read_full_http_request(&mut sock2).await;
            assert!(h2.starts_with("GET /fal-media/out.png "));
            assert!(
                !h2.to_ascii_lowercase().contains("authorization:"),
                "fal-ai Key must never be leaked to CDN download"
            );
            let mut resp2 = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: image/png\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                png_for_server.len()
            )
            .into_bytes();
            resp2.extend_from_slice(&png_for_server);
            sock2.write_all(&resp2).await.unwrap();
            drop(sock2);

            // 3. fal-ai data URI response
            let (mut sock3, _) = listener.accept().await.unwrap();
            let (h3, body3) = read_full_http_request(&mut sock3).await;
            assert!(h3.starts_with("POST /fal-ai/flux/schnell "));
            let req3: serde_json::Value = serde_json::from_str(&body3).unwrap();
            assert_eq!(req3["image_size"], "square_hd");
            let resp3_body = format!(
                r#"{{"images":[{{"url":"data:image/webp;base64,{webp_b64}"}}]}}"#
            );
            let resp3 = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                resp3_body.len(),
                resp3_body
            );
            sock3.write_all(resp3.as_bytes()).await.unwrap();
        });

        let out_dir = temp_path("fal_out_dir");
        let _ = fs::remove_dir_all(&out_dir);
        let url_file = out_dir.join("fal_url.png");
        let uri_file = out_dir.join("fal_uri.webp");

        let client = FetcherClient::new(None).unwrap();
        let r1 = client
            .generate_image(&GenerateImageRequest {
                provider: "fal-ai".to_string(),
                base_url: Some(format!("http://{addr}")),
                model: "fal-ai/flux/schnell".to_string(),
                api_key_env: Some(env_key.to_string()),
                prompt: "Dark terminal wallpaper".to_string(),
                aspect_ratio: Some("16:9".to_string()),
                output_path: url_file.to_string_lossy().into_owned(),
            })
            .await
            .expect("fal-ai URL download should succeed");

        assert_eq!(r1.provider, "fal-ai");
        assert_eq!(r1.model, "fal-ai/flux/schnell");
        assert_eq!(r1.mime_type, "image/png");
        assert_eq!(r1.bytes, png_bytes.len() as u64);
        assert_eq!(r1.sha256, sha256_bytes(&png_bytes));
        assert_eq!(fs::read(&url_file).unwrap(), png_bytes);

        let r2 = client
            .generate_image(&GenerateImageRequest {
                provider: "fal-ai".to_string(),
                base_url: Some(format!("http://{addr}")),
                model: "fal-ai/flux/schnell".to_string(),
                api_key_env: Some(env_key.to_string()),
                prompt: "Square badge".to_string(),
                aspect_ratio: None,
                output_path: uri_file.to_string_lossy().into_owned(),
            })
            .await
            .expect("fal-ai data URI should succeed");

        std::env::remove_var(env_key);
        server.await.unwrap();

        assert_eq!(r2.mime_type, "image/webp");
        assert_eq!(r2.bytes, webp_bytes.len() as u64);
        assert_eq!(r2.sha256, sha256_bytes(&webp_bytes));
        assert_eq!(fs::read(&uri_file).unwrap(), webp_bytes);

        let _ = fs::remove_dir_all(&out_dir);
    }

    #[tokio::test]
    async fn generate_image_maps_http_401_429_402_529_503_errors() {
        use crate::protocol::ErrorCode;

        let cases = [
            (
                401u16,
                "Unauthorized",
                r#"{"error":{"message":"invalid API key"}}"#,
                ErrorCode::AuthRequired,
                false,
            ),
            (
                429u16,
                "Too Many Requests",
                r#"{"error":{"message":"quota exceeded"}}"#,
                ErrorCode::RateLimited,
                true,
            ),
            (
                402u16,
                "Payment Required",
                r#"{"detail":"insufficient balance"}"#,
                ErrorCode::PaymentRequired,
                true,
            ),
            (
                529u16,
                "Overloaded",
                r#"{"error":{"message":"backend overloaded"}}"#,
                ErrorCode::Overloaded,
                true,
            ),
            (
                503u16,
                "Service Unavailable",
                r#"{"error":{"message":"temporarily unavailable"}}"#,
                ErrorCode::Overloaded,
                true,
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

            let out_file = temp_path(&format!("img_err_{status_code}.png"));
            let _ = fs::remove_file(&out_file);

            let client = FetcherClient::new(None).unwrap();
            let err = client
                .generate_image(&GenerateImageRequest {
                    provider: "gemini".to_string(),
                    base_url: Some(format!("http://{addr}")),
                    model: "imagen-3.0-generate-002".to_string(),
                    api_key_env: Some("SWEAT_MISSING_IMAGE_KEY".to_string()),
                    prompt: "Test error mapping".to_string(),
                    aspect_ratio: Some("16:9".to_string()),
                    output_path: out_file.to_string_lossy().into_owned(),
                })
                .await
                .expect_err("non-2xx status must error");

            server.await.unwrap();

            let body = err.to_error_body();
            assert_eq!(body.code, expected_code, "status {status_code}");
            assert_eq!(body.http_status, Some(status_code));
            assert_eq!(body.retryable, expected_retryable, "status {status_code}");
            assert!(
                !out_file.exists(),
                "failed image generation must not write output_path"
            );
        }
    }

    #[test]
    fn default_branch_candidates_include_main_master_and_dev() {
        assert_eq!(candidate_refs(None), vec!["main", "master", "dev"]);
        assert_eq!(candidate_refs(Some("release")), vec!["release"]);

        let repo_default = build_repo_candidates("anomalyco", "blood", None).unwrap();
        assert_eq!(
            repo_default,
            vec![
                (
                    "main".to_string(),
                    "https://codeload.github.com/anomalyco/blood/tar.gz/refs/heads/main"
                        .to_string(),
                ),
                (
                    "master".to_string(),
                    "https://codeload.github.com/anomalyco/blood/tar.gz/refs/heads/master"
                        .to_string(),
                ),
                (
                    "dev".to_string(),
                    "https://codeload.github.com/anomalyco/blood/tar.gz/refs/heads/dev"
                        .to_string(),
                ),
            ]
        );

        let repo_explicit = build_repo_candidates("anomalyco", "blood", Some("v0.0.23")).unwrap();
        assert_eq!(
            repo_explicit,
            vec![
                (
                    "v0.0.23".to_string(),
                    "https://codeload.github.com/anomalyco/blood/tar.gz/refs/heads/v0.0.23"
                        .to_string(),
                ),
                (
                    "v0.0.23".to_string(),
                    "https://codeload.github.com/anomalyco/blood/tar.gz/v0.0.23".to_string(),
                ),
            ]
        );
    }

    #[tokio::test]
    async fn default_branch_fallback_resolves_dev_after_main_and_master_404() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        let server = tokio::spawn(async move {
            let mut visited = Vec::new();
            for _ in 0..3 {
                let (mut sock, _) = listener.accept().await.unwrap();
                let (headers, _) = read_full_http_request(&mut sock).await;
                let path = headers
                    .lines()
                    .next()
                    .and_then(|l| l.split_whitespace().nth(1))
                    .unwrap_or("")
                    .to_string();
                visited.push(path.clone());

                if path == "/anomalyco/blood/dev/skills/blood/SKILL.md" {
                    let body = "# Blood Skill on dev";
                    let resp = format!(
                        "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        body.len(),
                        body
                    );
                    sock.write_all(resp.as_bytes()).await.unwrap();
                } else {
                    let resp =
                        "HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nnot found";
                    sock.write_all(resp.as_bytes()).await.unwrap();
                }
            }
            visited
        });

        let client = FetcherClient::new(None).unwrap();
        let candidates: Vec<(String, String)> = candidate_refs(None)
            .into_iter()
            .map(|r| {
                let url = format!("http://{addr}/anomalyco/blood/{r}/skills/blood/SKILL.md");
                (r, url)
            })
            .collect();

        let (resolved_ref, resolved_url, resp) = client
            .get_first_found(candidates, None, "file not found")
            .await
            .expect("should fall back from main -> master -> dev");

        let visited = server.await.unwrap();
        assert_eq!(
            visited,
            vec![
                "/anomalyco/blood/main/skills/blood/SKILL.md",
                "/anomalyco/blood/master/skills/blood/SKILL.md",
                "/anomalyco/blood/dev/skills/blood/SKILL.md",
            ]
        );
        assert_eq!(resolved_ref, "dev");
        assert_eq!(
            resolved_url,
            format!("http://{addr}/anomalyco/blood/dev/skills/blood/SKILL.md")
        );
        assert_eq!(resp.status(), StatusCode::OK);
        assert_eq!(resp.text().await.unwrap(), "# Blood Skill on dev");
    }
}
