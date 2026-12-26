use std::collections::HashSet;

use reqwest::header::{HeaderValue, RETRY_AFTER};
use reqwest::Response as HttpResponse;
use serde_json::{Map, Value};

use crate::protocol::{
    non_empty, ChatCompletionData, ChatCompletionRequest, FetcherError,
};

/// Trims whitespace and trailing slashes from a router base URL.
pub fn normalize_base_url(raw: &str) -> String {
    raw.trim().trim_end_matches('/').to_string()
}

/// Builds the ordered zero-token-cost metadata endpoints to probe for a router.
///
/// Order for a standard base URL (`https://api.example.com`):
/// 1. `{base_url}/v1/models`
/// 2. `{base_url}/models`
/// 3. `{base_url}/api/v1/models`
/// 4. `{base_url}/api/tags` (Ollama format)
///
/// If `base_url` already ends with `/v1`, starts with `{base_url}/models` and falls back
/// to root metadata paths without duplicating `/v1`.
pub fn build_probe_candidates(base_url: &str) -> Vec<String> {
    let base = normalize_base_url(base_url);
    let mut candidates = Vec::new();
    let mut push_unique = |url: String| {
        if !candidates.contains(&url) {
            candidates.push(url);
        }
    };

    if let Some(root) = base.strip_suffix("/v1") {
        push_unique(format!("{base}/models"));
        if !root.is_empty() {
            if let Some(origin) = root.strip_suffix("/api") {
                if !origin.is_empty() {
                    push_unique(format!("{origin}/models"));
                    push_unique(format!("{origin}/api/tags"));
                }
            } else {
                push_unique(format!("{root}/models"));
                push_unique(format!("{root}/api/v1/models"));
                push_unique(format!("{root}/api/tags"));
            }
        }
    } else if let Some(origin) = base.strip_suffix("/api") {
        push_unique(format!("{base}/v1/models"));
        push_unique(format!("{base}/models"));
        if !origin.is_empty() {
            push_unique(format!("{origin}/v1/models"));
        }
        push_unique(format!("{base}/tags"));
    } else {
        push_unique(format!("{base}/v1/models"));
        push_unique(format!("{base}/models"));
        push_unique(format!("{base}/api/v1/models"));
        push_unique(format!("{base}/api/tags"));
    }

    candidates
}

/// Builds the OpenAI-compatible chat completions endpoint URL.
///
/// Uses `{base_url}/chat/completions` when `base_url` ends with `/v1`,
/// or `{base_url}/v1/chat/completions` otherwise.
pub fn build_chat_completions_url(base_url: &str) -> String {
    let base = normalize_base_url(base_url);
    if base.ends_with("/chat/completions") {
        base
    } else if base.ends_with("/v1") {
        format!("{base}/chat/completions")
    } else {
        format!("{base}/v1/chat/completions")
    }
}

/// Resolves an optional API key ONLY from the named environment variable.
pub fn resolve_api_key(api_key_env: Option<&str>) -> Option<String> {
    let var_name = api_key_env?;
    std::env::var(var_name)
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

/// Builds a sensitive `Authorization: Bearer <key>` header value without ever exposing the secret in errors.
pub fn build_bearer_header(api_key: &str, env_var_name: &str) -> Result<HeaderValue, FetcherError> {
    let mut val = HeaderValue::from_str(&format!("Bearer {api_key}")).map_err(|_| {
        FetcherError::InvalidRequest(format!(
            "invalid header characters in API key from env var '{env_var_name}'"
        ))
    })?;
    val.set_sensitive(true);
    Ok(val)
}

/// Extracts model IDs and detects `"openai"` vs `"ollama"` format from a metadata response body.
///
/// Supported response shapes:
/// - OpenAI: `{"data": [{"id": "..."}, ...]}`
/// - Ollama: `{"models": [{"name": "..."}, ...]}`
/// - Bare array: `["model-a", "model-b"]` (or array of model objects)
pub fn parse_models_response(body: &[u8], endpoint_url: &str) -> Option<(String, Vec<String>)> {
    let value: Value = serde_json::from_slice(body).ok()?;
    let is_ollama_endpoint = endpoint_url
        .split('?')
        .next()
        .unwrap_or(endpoint_url)
        .trim_end_matches('/')
        .ends_with("/api/tags");

    if let Some(obj) = value.as_object() {
        if let Some(arr) = obj.get("data").and_then(Value::as_array) {
            let models = extract_model_ids(arr, &["id", "name", "model"]);
            if !arr.is_empty() && models.is_empty() {
                return None;
            }
            return Some(("openai".to_string(), models));
        }

        if let Some(arr) = obj.get("models").and_then(Value::as_array) {
            let models = extract_model_ids(arr, &["name", "model", "id"]);
            if !arr.is_empty() && models.is_empty() {
                return None;
            }
            let has_ollama_fields = arr.iter().any(|item| {
                item.as_object()
                    .is_some_and(|m| m.contains_key("name") || m.contains_key("model"))
            });
            let format = if is_ollama_endpoint || has_ollama_fields || arr.is_empty() {
                "ollama"
            } else {
                "openai"
            };
            return Some((format.to_string(), models));
        }

        return None;
    }

    if let Some(arr) = value.as_array() {
        let keys: &[&str] = if is_ollama_endpoint {
            &["name", "model", "id"]
        } else {
            &["id", "name", "model"]
        };
        let models = extract_model_ids(arr, keys);
        if !arr.is_empty() && models.is_empty() {
            return None;
        }
        let format = if is_ollama_endpoint {
            "ollama"
        } else {
            "openai"
        };
        return Some((format.to_string(), models));
    }

    None
}

fn extract_model_ids(items: &[Value], field_priority: &[&str]) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut out = Vec::new();

    for item in items {
        let candidate = match item {
            Value::String(s) => Some(s.as_str()),
            Value::Object(map) => field_priority
                .iter()
                .find_map(|key| map.get(*key).and_then(Value::as_str)),
            _ => None,
        };

        if let Some(raw) = candidate {
            let trimmed = raw.trim();
            if !trimmed.is_empty() && seen.insert(trimmed.to_string()) {
                out.push(trimmed.to_string());
            }
        }
    }

    out
}

/// Builds the single-turn OpenAI-compatible JSON request body for `chat_completion`.
pub fn build_chat_completion_payload(req: &ChatCompletionRequest) -> Value {
    let mut messages = Vec::new();
    if let Some(sys) = non_empty(&req.system_prompt) {
        messages.push(serde_json::json!({
            "role": "system",
            "content": sys,
        }));
    }
    messages.push(serde_json::json!({
        "role": "user",
        "content": req.prompt,
    }));

    let mut payload = Map::new();
    payload.insert(
        "model".to_string(),
        Value::String(req.model.trim().to_string()),
    );
    payload.insert("messages".to_string(), Value::Array(messages));
    payload.insert("stream".to_string(), Value::Bool(false));

    if let Some(max_tokens) = req.max_tokens {
        payload.insert("max_tokens".to_string(), Value::from(max_tokens));
    }
    if let Some(temperature) = req.temperature {
        payload.insert("temperature".to_string(), Value::from(temperature));
    }

    Value::Object(payload)
}

/// Parses an OpenAI-compatible or Ollama chat completion JSON response.
pub fn parse_chat_completion_response(
    body: &[u8],
    requested_model: &str,
) -> Result<ChatCompletionData, FetcherError> {
    let value: Value = serde_json::from_slice(body).map_err(|e| FetcherError::HttpError {
        message: format!("invalid JSON in chat completion response: {e}"),
        http_status: 200,
        retryable: false,
    })?;

    let obj = value.as_object().ok_or_else(|| FetcherError::HttpError {
        message: "chat completion response root must be a JSON object".to_string(),
        http_status: 200,
        retryable: false,
    })?;

    // Some proxies return HTTP 200 with a JSON error envelope and no choices.
    if !obj.contains_key("choices") && !obj.contains_key("message") {
        if let Some(err_val) = obj.get("error") {
            return Err(map_embedded_json_error(err_val));
        }
        return Err(FetcherError::HttpError {
            message: "chat completion response missing 'choices' array".to_string(),
            http_status: 200,
            retryable: false,
        });
    }

    let model = obj
        .get("model")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| requested_model.trim())
        .to_string();

    let (content, finish_reason) = if let Some(choices) = obj.get("choices").and_then(Value::as_array)
    {
        let first = choices.first().ok_or_else(|| FetcherError::HttpError {
            message: "chat completion response returned empty 'choices' array".to_string(),
            http_status: 200,
            retryable: false,
        })?;

        let content = first
            .get("message")
            .map(extract_message_content)
            .or_else(|| first.get("text").and_then(Value::as_str).map(str::to_string))
            .unwrap_or_default();

        let finish_reason = first
            .get("finish_reason")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();

        (content, finish_reason)
    } else if let Some(msg) = obj.get("message") {
        // Fallback for Ollama-native `/api/chat` response shape.
        let content = extract_message_content(msg);
        let finish_reason = obj
            .get("done_reason")
            .and_then(Value::as_str)
            .map(str::to_string)
            .unwrap_or_else(|| {
                if obj.get("done").and_then(Value::as_bool) == Some(true) {
                    "stop".to_string()
                } else {
                    String::new()
                }
            });
        (content, finish_reason)
    } else {
        return Err(FetcherError::HttpError {
            message: "chat completion response missing valid 'choices' array".to_string(),
            http_status: 200,
            retryable: false,
        });
    };

    let usage = obj.get("usage").and_then(Value::as_object);
    let prompt_tokens = usage
        .and_then(|u| u.get("prompt_tokens").or_else(|| u.get("input_tokens")))
        .or_else(|| obj.get("prompt_eval_count"))
        .and_then(Value::as_u64)
        .unwrap_or(0);

    let completion_tokens = usage
        .and_then(|u| {
            u.get("completion_tokens")
                .or_else(|| u.get("output_tokens"))
        })
        .or_else(|| obj.get("eval_count"))
        .and_then(Value::as_u64)
        .unwrap_or(0);

    let total_tokens = usage
        .and_then(|u| u.get("total_tokens"))
        .and_then(Value::as_u64)
        .unwrap_or_else(|| prompt_tokens.saturating_add(completion_tokens));

    Ok(ChatCompletionData {
        model,
        content,
        finish_reason,
        prompt_tokens,
        completion_tokens,
        total_tokens,
    })
}

fn extract_message_content(msg: &Value) -> String {
    if let Some(content) = msg.get("content") {
        if let Some(s) = content.as_str() {
            return s.to_string();
        }
        if let Some(parts) = content.as_array() {
            let joined: String = parts
                .iter()
                .filter_map(|p| {
                    p.as_str()
                        .or_else(|| p.get("text").and_then(Value::as_str))
                })
                .collect::<Vec<_>>()
                .join("");
            if !joined.is_empty() {
                return joined;
            }
        }
    }

    // Reasoning-only fallback when content is null/absent.
    if let Some(reasoning) = msg.get("reasoning_content").and_then(Value::as_str) {
        return reasoning.to_string();
    }

    String::new()
}

pub(crate) fn map_embedded_json_error(err_val: &Value) -> FetcherError {
    let msg = err_val
        .get("message")
        .and_then(Value::as_str)
        .or_else(|| err_val.as_str())
        .unwrap_or("upstream provider returned an error")
        .chars()
        .take(200)
        .collect::<String>();

    let code_u16 = err_val
        .get("code")
        .and_then(Value::as_u64)
        .and_then(|c| u16::try_from(c).ok());

    match code_u16 {
        Some(429) => FetcherError::RateLimited {
            message: format!("upstream rate limit error: {msg}"),
            http_status: Some(429),
        },
        Some(402) => FetcherError::PaymentRequired {
            message: format!("upstream payment required error: {msg}"),
            http_status: Some(402),
        },
        Some(529) => FetcherError::Overloaded {
            message: format!("upstream overloaded error: {msg}"),
            http_status: Some(529),
        },
        Some(503) => FetcherError::Overloaded {
            message: format!("upstream service unavailable error: {msg}"),
            http_status: Some(503),
        },
        Some(401) | Some(403) => FetcherError::AuthRequired {
            message: format!("upstream authentication error: {msg}"),
            http_status: code_u16,
        },
        _ => FetcherError::HttpError {
            message: format!("upstream provider error: {msg}"),
            http_status: code_u16.unwrap_or(200),
            retryable: false,
        },
    }
}

/// Extracts a concise human-readable error snippet from a raw HTTP error body.
pub fn extract_error_snippet(raw_body: &str) -> String {
    let trimmed = raw_body.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    if let Ok(val) = serde_json::from_str::<Value>(trimmed) {
        if let Some(msg) = val
            .get("error")
            .and_then(|e| e.get("message").and_then(Value::as_str).or_else(|| e.as_str()))
            .or_else(|| val.get("message").and_then(Value::as_str))
            .or_else(|| val.get("detail").and_then(Value::as_str))
        {
            return msg.trim().chars().take(200).collect();
        }
    }
    trimmed.chars().take(200).collect()
}

/// Maps non-2xx HTTP status codes from OpenAI-compatible routers & Ollama into deterministic
/// protocol v1 errors so Sweat Harness Auto-Failover triggers reliably.
pub async fn map_router_error_status(
    url: &str,
    resp: HttpResponse,
    api_key_env: Option<&str>,
    key_present: bool,
) -> FetcherError {
    let status = resp.status();
    let code = status.as_u16();
    let headers = resp.headers().clone();

    let rate_limited_header = headers
        .get("x-ratelimit-remaining")
        .and_then(|v| v.to_str().ok())
        .is_some_and(|v| v.trim() == "0")
        || headers.contains_key(RETRY_AFTER);

    let raw_body = resp.text().await.unwrap_or_default();
    let snippet = extract_error_snippet(&raw_body);
    let suffix = if snippet.is_empty() {
        String::new()
    } else {
        format!(": {snippet}")
    };

    let auth_hint = match (api_key_env, key_present) {
        (Some(var), false) => format!("; environment variable '{var}' is not set or empty"),
        (Some(var), true) => format!("; check credentials in environment variable '{var}'"),
        (None, _) => "; provide 'api_key_env' if this router requires authentication".to_string(),
    };

    match code {
        429 => FetcherError::RateLimited {
            message: format!("HTTP 429 Too Many Requests for {url}{suffix}"),
            http_status: Some(429),
        },
        402 => FetcherError::PaymentRequired {
            message: format!("HTTP 402 Payment Required for {url}{suffix}"),
            http_status: Some(402),
        },
        529 | 503 => FetcherError::Overloaded {
            message: format!("HTTP {code} Overloaded for {url}{suffix}"),
            http_status: Some(code),
        },
        401 => FetcherError::AuthRequired {
            message: format!("HTTP 401 Unauthorized for {url}{auth_hint}{suffix}"),
            http_status: Some(401),
        },
        403 => {
            if rate_limited_header || snippet.to_ascii_lowercase().contains("rate limit") {
                FetcherError::RateLimited {
                    message: format!("HTTP 403 rate limited for {url}{suffix}"),
                    http_status: Some(403),
                }
            } else {
                FetcherError::AuthRequired {
                    message: format!("HTTP 403 Forbidden for {url}{auth_hint}{suffix}"),
                    http_status: Some(403),
                }
            }
        }
        404 => FetcherError::NotFound {
            message: format!("HTTP 404 Not Found for {url}{suffix}"),
            http_status: Some(404),
        },
        _ => {
            let retryable = status.is_server_error() || code == 408;
            FetcherError::HttpError {
                message: format!("HTTP {code} for {url}{suffix}"),
                http_status: code,
                retryable,
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_probe_candidates_in_spec_order() {
        assert_eq!(
            build_probe_candidates("https://api.example.com/"),
            vec![
                "https://api.example.com/v1/models",
                "https://api.example.com/models",
                "https://api.example.com/api/v1/models",
                "https://api.example.com/api/tags",
            ]
        );

        assert_eq!(
            build_probe_candidates("http://localhost:11434/v1"),
            vec![
                "http://localhost:11434/v1/models",
                "http://localhost:11434/models",
                "http://localhost:11434/api/v1/models",
                "http://localhost:11434/api/tags",
            ]
        );

        assert_eq!(
            build_probe_candidates("https://openrouter.ai/api/v1"),
            vec![
                "https://openrouter.ai/api/v1/models",
                "https://openrouter.ai/models",
                "https://openrouter.ai/api/tags",
            ]
        );
    }

    #[test]
    fn builds_chat_completions_urls_cleanly() {
        assert_eq!(
            build_chat_completions_url("https://api.example.com"),
            "https://api.example.com/v1/chat/completions"
        );
        assert_eq!(
            build_chat_completions_url("https://api.example.com/"),
            "https://api.example.com/v1/chat/completions"
        );
        assert_eq!(
            build_chat_completions_url("http://localhost:11434/v1"),
            "http://localhost:11434/v1/chat/completions"
        );
        assert_eq!(
            build_chat_completions_url("http://localhost:11434/v1/"),
            "http://localhost:11434/v1/chat/completions"
        );
        assert_eq!(
            build_chat_completions_url("https://openrouter.ai/api/v1"),
            "https://openrouter.ai/api/v1/chat/completions"
        );
    }

    #[test]
    fn parses_openai_ollama_and_bare_array_models() {
        let openai = br#"{"object":"list","data":[{"id":"gpt-4o"},{"id":"deepseek/deepseek-chat"},{"id":"gpt-4o"}]}"#;
        let (fmt, models) =
            parse_models_response(openai, "https://api.example.com/v1/models").unwrap();
        assert_eq!(fmt, "openai");
        assert_eq!(models, vec!["gpt-4o", "deepseek/deepseek-chat"]);

        let ollama = br#"{"models":[{"name":"qwen2.5-coder:14b","size":9000},{"name":"llama3.2:latest"}]}"#;
        let (fmt2, models2) =
            parse_models_response(ollama, "http://localhost:11434/api/tags").unwrap();
        assert_eq!(fmt2, "ollama");
        assert_eq!(models2, vec!["qwen2.5-coder:14b", "llama3.2:latest"]);

        let bare = br#"["claude-sonnet-4","o3-mini"]"#;
        let (fmt3, models3) = parse_models_response(bare, "https://proxy.local/models").unwrap();
        assert_eq!(fmt3, "openai");
        assert_eq!(models3, vec!["claude-sonnet-4", "o3-mini"]);

        // Reject HTML or unrelated JSON objects so probing can fall through cleanly.
        assert!(parse_models_response(b"<html>not models</html>", "http://x/v1/models").is_none());
        assert!(parse_models_response(br#"{"status":"ok"}"#, "http://x/v1/models").is_none());
    }

    #[test]
    fn parses_chat_completion_openai_and_usage() {
        let body = br#"{
            "id": "chatcmpl-123",
            "model": "deepseek-chat",
            "choices": [{
                "index": 0,
                "message": {"role": "assistant", "content": "Hello from Harness!"},
                "finish_reason": "stop"
            }],
            "usage": {
                "prompt_tokens": 21,
                "completion_tokens": 9,
                "total_tokens": 30
            }
        }"#;

        let parsed = parse_chat_completion_response(body, "fallback-model").unwrap();
        assert_eq!(parsed.model, "deepseek-chat");
        assert_eq!(parsed.content, "Hello from Harness!");
        assert_eq!(parsed.finish_reason, "stop");
        assert_eq!(parsed.prompt_tokens, 21);
        assert_eq!(parsed.completion_tokens, 9);
        assert_eq!(parsed.total_tokens, 30);
    }

    #[test]
    fn builds_chat_completion_payload_omitting_optional_nulls() {
        let req = ChatCompletionRequest {
            base_url: "http://localhost:11434/v1".to_string(),
            api_key_env: None,
            model: "qwen2.5-coder:14b".to_string(),
            system_prompt: Some("   ".to_string()),
            prompt: "Write hello world".to_string(),
            max_tokens: None,
            temperature: None,
        };
        let payload = build_chat_completion_payload(&req);
        assert_eq!(payload["model"], "qwen2.5-coder:14b");
        assert_eq!(payload["stream"], false);
        assert_eq!(payload["messages"].as_array().unwrap().len(), 1);
        assert_eq!(payload["messages"][0]["role"], "user");
        assert!(payload.get("max_tokens").is_none());
        assert!(payload.get("temperature").is_none());

        let req_full = ChatCompletionRequest {
            base_url: "https://api.example.com".to_string(),
            api_key_env: Some("CUSTOM_KEY".to_string()),
            model: "deepseek-chat".to_string(),
            system_prompt: Some("Be concise.".to_string()),
            prompt: "Ping".to_string(),
            max_tokens: Some(128),
            temperature: Some(0.2),
        };
        let payload_full = build_chat_completion_payload(&req_full);
        assert_eq!(payload_full["messages"].as_array().unwrap().len(), 2);
        assert_eq!(payload_full["messages"][0]["role"], "system");
        assert_eq!(payload_full["messages"][0]["content"], "Be concise.");
        assert_eq!(payload_full["max_tokens"], 128);
        assert_eq!(payload_full["temperature"], 0.2);
    }
}
