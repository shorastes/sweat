use reqwest::header::HeaderValue;
use serde_json::{json, Value};

use crate::protocol::{non_empty, FetcherError, GenerateImageRequest};
use crate::router::{map_embedded_json_error, normalize_base_url};

pub const DEFAULT_GEMINI_BASE_URL: &str = "https://generativelanguage.googleapis.com";
pub const DEFAULT_OPENAI_BASE_URL: &str = "https://api.openai.com";
pub const DEFAULT_FAL_AI_BASE_URL: &str = "https://fal.run";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ImageProvider {
    Gemini,
    OpenAi,
    FalAi,
}

impl ImageProvider {
    pub fn parse(raw: &str) -> Result<Self, FetcherError> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "gemini" => Ok(Self::Gemini),
            "openai" => Ok(Self::OpenAi),
            "fal-ai" => Ok(Self::FalAi),
            other => Err(FetcherError::InvalidRequest(format!(
                "unsupported image provider '{other}'; expected 'gemini', 'openai', or 'fal-ai'"
            ))),
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Gemini => "gemini",
            Self::OpenAi => "openai",
            Self::FalAi => "fal-ai",
        }
    }
}

/// Extracted image artifact from a provider API response (either already decoded bytes or a remote URL to download).
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ParsedImageOutcome {
    Bytes {
        bytes: Vec<u8>,
        mime_type: String,
    },
    DownloadUrl {
        url: String,
        hinted_mime: Option<String>,
    },
}

/// Builds the provider endpoint URL using the default cloud origin or an optional `base_url` override.
pub fn build_image_endpoint_url(
    provider: ImageProvider,
    base_url: Option<&str>,
    model: &str,
) -> String {
    let model_trimmed = model.trim();
    match provider {
        ImageProvider::Gemini => {
            let base = normalize_base_url(base_url.unwrap_or(DEFAULT_GEMINI_BASE_URL));
            let clean_model = model_trimmed
                .trim_start_matches('/')
                .strip_prefix("models/")
                .unwrap_or(model_trimmed.trim_start_matches('/'));
            if base.ends_with("/v1beta") {
                format!("{base}/models/{clean_model}:predict")
            } else {
                format!("{base}/v1beta/models/{clean_model}:predict")
            }
        }
        ImageProvider::OpenAi => {
            let base = normalize_base_url(base_url.unwrap_or(DEFAULT_OPENAI_BASE_URL));
            if base.ends_with("/images/generations") {
                base
            } else if base.ends_with("/v1") {
                format!("{base}/images/generations")
            } else {
                format!("{base}/v1/images/generations")
            }
        }
        ImageProvider::FalAi => {
            let base = normalize_base_url(base_url.unwrap_or(DEFAULT_FAL_AI_BASE_URL));
            let clean_model = model_trimmed.trim_start_matches('/');
            format!("{base}/{clean_model}")
        }
    }
}

/// Builds a sensitive `x-goog-api-key` header value for Google Gemini / Imagen.
pub fn build_google_api_key_header(
    api_key: &str,
    env_var_name: &str,
) -> Result<HeaderValue, FetcherError> {
    let mut val = HeaderValue::from_str(api_key).map_err(|_| {
        FetcherError::InvalidRequest(format!(
            "invalid header characters in API key from env var '{env_var_name}'"
        ))
    })?;
    val.set_sensitive(true);
    Ok(val)
}

/// Builds a sensitive `Authorization: Key <key>` header value for fal.ai.
pub fn build_fal_key_header(
    api_key: &str,
    env_var_name: &str,
) -> Result<HeaderValue, FetcherError> {
    let mut val = HeaderValue::from_str(&format!("Key {api_key}")).map_err(|_| {
        FetcherError::InvalidRequest(format!(
            "invalid header characters in API key from env var '{env_var_name}'"
        ))
    })?;
    val.set_sensitive(true);
    Ok(val)
}

/// Maps a requested `aspect_ratio` (e.g. `"16:9"`, `"9:16"`, `"1:1"`) into an OpenAI `size` string.
pub fn map_openai_size(model: &str, aspect_ratio: Option<&str>) -> String {
    let raw = aspect_ratio
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("1:1");

    if is_explicit_dimensions(raw) {
        return raw.to_ascii_lowercase();
    }

    let is_gpt_image = model.trim().to_ascii_lowercase().starts_with("gpt-image");
    match raw.to_ascii_lowercase().as_str() {
        "16:9" | "3:2" | "4:3" | "21:9" | "landscape" => {
            if is_gpt_image {
                "1536x1024".to_string()
            } else {
                "1792x1024".to_string()
            }
        }
        "9:16" | "2:3" | "3:4" | "4:5" | "portrait" => {
            if is_gpt_image {
                "1024x1536".to_string()
            } else {
                "1024x1792".to_string()
            }
        }
        "1:1" | "square" => "1024x1024".to_string(),
        _ => "1024x1024".to_string(),
    }
}

/// Maps a requested `aspect_ratio` into a fal.ai `image_size` enum preset.
pub fn map_fal_image_size(aspect_ratio: Option<&str>) -> String {
    let raw = aspect_ratio
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("1:1");

    match raw.to_ascii_lowercase().as_str() {
        "square_hd" | "square" | "portrait_4_3" | "portrait_16_9" | "landscape_4_3"
        | "landscape_16_9" => raw.to_ascii_lowercase(),
        "16:9" | "3:2" | "21:9" | "landscape" => "landscape_16_9".to_string(),
        "4:3" => "landscape_4_3".to_string(),
        "9:16" | "2:3" | "portrait" => "portrait_16_9".to_string(),
        "3:4" | "4:5" => "portrait_4_3".to_string(),
        "1:1" => "square_hd".to_string(),
        _ => "square_hd".to_string(),
    }
}

fn is_explicit_dimensions(raw: &str) -> bool {
    let lower = raw.to_ascii_lowercase();
    let Some((w, h)) = lower.split_once('x') else {
        return false;
    };
    !w.is_empty()
        && !h.is_empty()
        && w.chars().all(|c| c.is_ascii_digit())
        && h.chars().all(|c| c.is_ascii_digit())
}

/// Builds the provider-specific JSON request payload.
pub fn build_image_request_payload(provider: ImageProvider, req: &GenerateImageRequest) -> Value {
    let prompt = req.prompt.trim();
    let aspect = non_empty(&req.aspect_ratio);

    match provider {
        ImageProvider::Gemini => json!({
            "instances": [{ "prompt": prompt }],
            "parameters": {
                "sampleCount": 1,
                "aspectRatio": aspect.unwrap_or("1:1"),
            }
        }),
        ImageProvider::OpenAi => json!({
            "model": req.model.trim(),
            "prompt": prompt,
            "n": 1,
            "size": map_openai_size(&req.model, aspect),
            "response_format": "b64_json",
        }),
        ImageProvider::FalAi => json!({
            "prompt": prompt,
            "image_size": map_fal_image_size(aspect),
            "num_images": 1,
        }),
    }
}

/// Parses a provider JSON response into either decoded image bytes or a URL to download.
pub fn parse_image_response(
    provider: ImageProvider,
    body: &[u8],
) -> Result<ParsedImageOutcome, FetcherError> {
    let value: Value = serde_json::from_slice(body).map_err(|e| FetcherError::HttpError {
        message: format!("invalid JSON in {} image response: {e}", provider.as_str()),
        http_status: 200,
        retryable: false,
    })?;

    let obj = value.as_object().ok_or_else(|| FetcherError::HttpError {
        message: format!(
            "{} image response root must be a JSON object",
            provider.as_str()
        ),
        http_status: 200,
        retryable: false,
    })?;

    match provider {
        ImageProvider::Gemini => parse_gemini_response(obj),
        ImageProvider::OpenAi => parse_openai_response(obj),
        ImageProvider::FalAi => parse_fal_response(obj),
    }
}

fn parse_gemini_response(
    obj: &serde_json::Map<String, Value>,
) -> Result<ParsedImageOutcome, FetcherError> {
    let Some(predictions) = obj.get("predictions").and_then(Value::as_array) else {
        if let Some(err_val) = obj.get("error") {
            return Err(map_embedded_json_error(err_val));
        }
        return Err(FetcherError::HttpError {
            message: "gemini image response missing 'predictions' array".to_string(),
            http_status: 200,
            retryable: false,
        });
    };

    let first = predictions.first().ok_or_else(|| FetcherError::HttpError {
        message: "gemini image response returned empty 'predictions' array".to_string(),
        http_status: 200,
        retryable: false,
    })?;

    let b64 = first
        .get("bytesBase64Encoded")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| FetcherError::HttpError {
            message: "gemini image response missing 'predictions[0].bytesBase64Encoded'".to_string(),
            http_status: 200,
            retryable: false,
        })?;

    let explicit_mime = first
        .get("mimeType")
        .and_then(Value::as_str)
        .and_then(normalize_image_mime);

    let (bytes, data_uri_mime) = decode_base64_or_data_uri(b64)?;
    if bytes.is_empty() {
        return Err(FetcherError::HttpError {
            message: "gemini image response decoded to empty image payload".to_string(),
            http_status: 200,
            retryable: false,
        });
    }

    let mime_type = explicit_mime
        .or(data_uri_mime)
        .or_else(|| sniff_image_mime(&bytes).map(str::to_string))
        .unwrap_or_else(|| "image/png".to_string());

    Ok(ParsedImageOutcome::Bytes { bytes, mime_type })
}

fn parse_openai_response(
    obj: &serde_json::Map<String, Value>,
) -> Result<ParsedImageOutcome, FetcherError> {
    let Some(data) = obj.get("data").and_then(Value::as_array) else {
        if let Some(err_val) = obj.get("error") {
            return Err(map_embedded_json_error(err_val));
        }
        return Err(FetcherError::HttpError {
            message: "openai image response missing 'data' array".to_string(),
            http_status: 200,
            retryable: false,
        });
    };

    let first = data.first().ok_or_else(|| FetcherError::HttpError {
        message: "openai image response returned empty 'data' array".to_string(),
        http_status: 200,
        retryable: false,
    })?;

    let root_format_mime = obj
        .get("output_format")
        .and_then(Value::as_str)
        .and_then(format_name_to_mime);
    let item_mime = first
        .get("mime_type")
        .and_then(Value::as_str)
        .and_then(normalize_image_mime)
        .or(root_format_mime);

    if let Some(b64) = first
        .get("b64_json")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        let (bytes, data_uri_mime) = decode_base64_or_data_uri(b64)?;
        if bytes.is_empty() {
            return Err(FetcherError::HttpError {
                message: "openai image response decoded to empty image payload".to_string(),
                http_status: 200,
                retryable: false,
            });
        }
        let mime_type = item_mime
            .or(data_uri_mime)
            .or_else(|| sniff_image_mime(&bytes).map(str::to_string))
            .unwrap_or_else(|| "image/png".to_string());
        return Ok(ParsedImageOutcome::Bytes { bytes, mime_type });
    }

    if let Some(url) = first
        .get("url")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        if is_data_uri(url) {
            let (bytes, data_uri_mime) = decode_data_uri(url)?;
            if bytes.is_empty() {
                return Err(FetcherError::HttpError {
                    message: "openai data URI decoded to empty image payload".to_string(),
                    http_status: 200,
                    retryable: false,
                });
            }
            let mime_type = item_mime
                .or(data_uri_mime)
                .or_else(|| sniff_image_mime(&bytes).map(str::to_string))
                .unwrap_or_else(|| "image/png".to_string());
            return Ok(ParsedImageOutcome::Bytes { bytes, mime_type });
        }
        return Ok(ParsedImageOutcome::DownloadUrl {
            url: url.to_string(),
            hinted_mime: item_mime,
        });
    }

    Err(FetcherError::HttpError {
        message: "openai image response missing both 'data[0].b64_json' and 'data[0].url'"
            .to_string(),
        http_status: 200,
        retryable: false,
    })
}

fn parse_fal_response(
    obj: &serde_json::Map<String, Value>,
) -> Result<ParsedImageOutcome, FetcherError> {
    let Some(images) = obj.get("images").and_then(Value::as_array) else {
        if let Some(err_val) = obj.get("error") {
            return Err(map_embedded_json_error(err_val));
        }
        return Err(FetcherError::HttpError {
            message: "fal-ai image response missing 'images' array".to_string(),
            http_status: 200,
            retryable: false,
        });
    };

    let first = images.first().ok_or_else(|| FetcherError::HttpError {
        message: "fal-ai image response returned empty 'images' array".to_string(),
        http_status: 200,
        retryable: false,
    })?;

    let url = first
        .get("url")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| FetcherError::HttpError {
            message: "fal-ai image response missing 'images[0].url'".to_string(),
            http_status: 200,
            retryable: false,
        })?;

    let content_type_hint = first
        .get("content_type")
        .and_then(Value::as_str)
        .and_then(normalize_image_mime);

    if is_data_uri(url) {
        let (bytes, data_uri_mime) = decode_data_uri(url)?;
        if bytes.is_empty() {
            return Err(FetcherError::HttpError {
                message: "fal-ai data URI decoded to empty image payload".to_string(),
                http_status: 200,
                retryable: false,
            });
        }
        let mime_type = data_uri_mime
            .or(content_type_hint)
            .or_else(|| sniff_image_mime(&bytes).map(str::to_string))
            .unwrap_or_else(|| "image/png".to_string());
        return Ok(ParsedImageOutcome::Bytes { bytes, mime_type });
    }

    Ok(ParsedImageOutcome::DownloadUrl {
        url: url.to_string(),
        hinted_mime: content_type_hint,
    })
}

fn is_data_uri(raw: &str) -> bool {
    raw.len() >= 5 && raw[..5].eq_ignore_ascii_case("data:")
}

fn decode_base64_or_data_uri(raw: &str) -> Result<(Vec<u8>, Option<String>), FetcherError> {
    if is_data_uri(raw) {
        decode_data_uri(raw)
    } else {
        Ok((decode_base64(raw)?, None))
    }
}

/// Decodes a `data:<mime>;base64,<payload>` URI cleanly using pure Rust.
pub fn decode_data_uri(uri: &str) -> Result<(Vec<u8>, Option<String>), FetcherError> {
    if !is_data_uri(uri) {
        return Err(FetcherError::HttpError {
            message: "expected data: URI".to_string(),
            http_status: 200,
            retryable: false,
        });
    }
    let rest = &uri[5..];
    let (meta, payload) = rest.split_once(',').ok_or_else(|| FetcherError::HttpError {
        message: "malformed data URI: missing ',' separator".to_string(),
        http_status: 200,
        retryable: false,
    })?;

    let mut parts = meta.split(';');
    let mime = parts
        .next()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .and_then(normalize_image_mime);
    let is_b64 = parts.any(|p| p.trim().eq_ignore_ascii_case("base64"));
    if !is_b64 {
        return Err(FetcherError::HttpError {
            message: "unsupported data URI encoding; expected ';base64'".to_string(),
            http_status: 200,
            retryable: false,
        });
    }

    let bytes = decode_base64(payload)?;
    Ok((bytes, mime))
}

/// Pure-Rust std-only Base64 decoder (supports standard & URL-safe alphabets, optional padding, and ASCII whitespace).
pub fn decode_base64(input: &str) -> Result<Vec<u8>, FetcherError> {
    let mut vals: Vec<u8> = Vec::with_capacity(input.len());
    let mut padding = 0usize;

    for b in input.bytes() {
        if b.is_ascii_whitespace() {
            continue;
        }
        if b == b'=' {
            padding += 1;
            if padding > 2 {
                return Err(FetcherError::HttpError {
                    message: "invalid base64 payload: excessive '=' padding".to_string(),
                    http_status: 200,
                    retryable: false,
                });
            }
            continue;
        }
        if padding > 0 {
            return Err(FetcherError::HttpError {
                message: "invalid base64 payload: non-padding character after '='".to_string(),
                http_status: 200,
                retryable: false,
            });
        }
        let v = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            _ => {
                return Err(FetcherError::HttpError {
                    message: format!("invalid base64 character byte 0x{b:02X}"),
                    http_status: 200,
                    retryable: false,
                });
            }
        };
        vals.push(v);
    }

    if padding > 0 && (vals.len() + padding) % 4 != 0 {
        return Err(FetcherError::HttpError {
            message: "invalid base64 payload: padded length is not a multiple of 4".to_string(),
            http_status: 200,
            retryable: false,
        });
    }

    let rem = vals.len() % 4;
    if rem == 1 {
        return Err(FetcherError::HttpError {
            message: "invalid base64 payload: dangling single character".to_string(),
            http_status: 200,
            retryable: false,
        });
    }

    let mut out = Vec::with_capacity((vals.len() / 4) * 3 + 2);
    let full_len = vals.len() - rem;
    let mut i = 0;
    while i < full_len {
        let a = vals[i];
        let b = vals[i + 1];
        let c = vals[i + 2];
        let d = vals[i + 3];
        out.push((a << 2) | (b >> 4));
        out.push((b << 4) | (c >> 2));
        out.push((c << 6) | d);
        i += 4;
    }

    match rem {
        2 => {
            let a = vals[full_len];
            let b = vals[full_len + 1];
            out.push((a << 2) | (b >> 4));
        }
        3 => {
            let a = vals[full_len];
            let b = vals[full_len + 1];
            let c = vals[full_len + 2];
            out.push((a << 2) | (b >> 4));
            out.push((b << 4) | (c >> 2));
        }
        _ => {}
    }

    Ok(out)
}

/// Normalizes a `Content-Type` / MIME string (stripping parameters) if it is an `image/*` type.
pub fn normalize_image_mime(raw: &str) -> Option<String> {
    let base = raw.split(';').next()?.trim().to_ascii_lowercase();
    if base.starts_with("image/") && base.len() > "image/".len() {
        Some(base)
    } else {
        None
    }
}

fn format_name_to_mime(fmt: &str) -> Option<String> {
    match fmt.trim().to_ascii_lowercase().as_str() {
        "png" => Some("image/png".to_string()),
        "jpg" | "jpeg" => Some("image/jpeg".to_string()),
        "webp" => Some("image/webp".to_string()),
        "gif" => Some("image/gif".to_string()),
        other => normalize_image_mime(other),
    }
}

/// Sniffs common raster image formats from magic bytes.
pub fn sniff_image_mime(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(&[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) {
        Some("image/png")
    } else if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Some("image/jpeg")
    } else if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        Some("image/webp")
    } else if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") {
        Some("image/gif")
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn encode_base64_test(data: &[u8]) -> String {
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

    #[test]
    fn builds_provider_urls_with_defaults_and_overrides() {
        assert_eq!(
            build_image_endpoint_url(ImageProvider::Gemini, None, "imagen-3.0-generate-002"),
            "https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict"
        );
        assert_eq!(
            build_image_endpoint_url(
                ImageProvider::Gemini,
                Some("http://127.0.0.1:9000/"),
                "imagen-3.0-generate-002"
            ),
            "http://127.0.0.1:9000/v1beta/models/imagen-3.0-generate-002:predict"
        );
        assert_eq!(
            build_image_endpoint_url(
                ImageProvider::Gemini,
                Some("http://127.0.0.1:9000/v1beta"),
                "models/imagen-3.0-generate-002"
            ),
            "http://127.0.0.1:9000/v1beta/models/imagen-3.0-generate-002:predict"
        );

        assert_eq!(
            build_image_endpoint_url(ImageProvider::OpenAi, None, "dall-e-3"),
            "https://api.openai.com/v1/images/generations"
        );
        assert_eq!(
            build_image_endpoint_url(ImageProvider::OpenAi, Some("http://127.0.0.1:9000"), "dall-e-3"),
            "http://127.0.0.1:9000/v1/images/generations"
        );
        assert_eq!(
            build_image_endpoint_url(
                ImageProvider::OpenAi,
                Some("http://127.0.0.1:9000/v1/"),
                "dall-e-3"
            ),
            "http://127.0.0.1:9000/v1/images/generations"
        );

        assert_eq!(
            build_image_endpoint_url(ImageProvider::FalAi, None, "fal-ai/flux/schnell"),
            "https://fal.run/fal-ai/flux/schnell"
        );
        assert_eq!(
            build_image_endpoint_url(
                ImageProvider::FalAi,
                Some("http://127.0.0.1:9000/"),
                "fal-ai/flux/schnell"
            ),
            "http://127.0.0.1:9000/fal-ai/flux/schnell"
        );
    }

    #[test]
    fn maps_aspect_ratios_for_openai_and_fal_ai() {
        assert_eq!(map_openai_size("dall-e-3", Some("16:9")), "1792x1024");
        assert_eq!(map_openai_size("dall-e-3", Some("9:16")), "1024x1792");
        assert_eq!(map_openai_size("dall-e-3", Some("1:1")), "1024x1024");
        assert_eq!(map_openai_size("dall-e-3", None), "1024x1024");
        assert_eq!(map_openai_size("gpt-image-1", Some("16:9")), "1536x1024");
        assert_eq!(map_openai_size("gpt-image-1", Some("9:16")), "1024x1536");
        assert_eq!(map_openai_size("dall-e-3", Some("512x512")), "512x512");

        assert_eq!(map_fal_image_size(Some("16:9")), "landscape_16_9");
        assert_eq!(map_fal_image_size(Some("4:3")), "landscape_4_3");
        assert_eq!(map_fal_image_size(Some("9:16")), "portrait_16_9");
        assert_eq!(map_fal_image_size(Some("3:4")), "portrait_4_3");
        assert_eq!(map_fal_image_size(Some("1:1")), "square_hd");
        assert_eq!(map_fal_image_size(None), "square_hd");
        assert_eq!(map_fal_image_size(Some("landscape_16_9")), "landscape_16_9");
    }

    #[test]
    fn decodes_base64_and_data_uris_pure_rust() {
        // Test vectors across all length mod 3 classes and binary PNG magic bytes.
        let samples: &[&[u8]] = &[
            b"",
            b"f",
            b"fo",
            b"foo",
            b"foob",
            b"fooba",
            b"foobar",
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\xff\xfe\xfd",
        ];
        for sample in samples {
            let encoded = encode_base64_test(sample);
            assert_eq!(decode_base64(&encoded).unwrap(), *sample);
            // Unpadded variant should decode identically.
            assert_eq!(decode_base64(encoded.trim_end_matches('=')).unwrap(), *sample);
        }

        // Line-wrapped base64 with whitespace.
        assert_eq!(decode_base64("Zm9v\r\n  YmFy\n").unwrap(), b"foobar");

        // Data URI decoding.
        let png = b"\x89PNG\r\n\x1a\nhello";
        let uri = format!("data:image/png;base64,{}", encode_base64_test(png));
        let (bytes, mime) = decode_data_uri(&uri).unwrap();
        assert_eq!(bytes, png);
        assert_eq!(mime.as_deref(), Some("image/png"));

        // Invalid base64 inputs must error.
        assert!(decode_base64("abc$").is_err());
        assert!(decode_base64("a").is_err());
        assert!(decode_base64("Zg=a").is_err());
        assert!(decode_base64("Zg===").is_err());
        assert!(decode_data_uri("data:image/png,rawtext").is_err());
    }

    #[test]
    fn parses_gemini_openai_and_fal_responses() {
        let png = b"\x89PNG\r\n\x1a\nMOCKPNGDATA";
        let b64 = encode_base64_test(png);

        let gemini_json = serde_json::to_vec(&json!({
            "predictions": [{
                "bytesBase64Encoded": b64,
                "mimeType": "image/jpeg"
            }]
        }))
        .unwrap();
        assert_eq!(
            parse_image_response(ImageProvider::Gemini, &gemini_json).unwrap(),
            ParsedImageOutcome::Bytes {
                bytes: png.to_vec(),
                mime_type: "image/jpeg".to_string(),
            }
        );

        let openai_b64_json = serde_json::to_vec(&json!({
            "data": [{ "b64_json": b64 }]
        }))
        .unwrap();
        assert_eq!(
            parse_image_response(ImageProvider::OpenAi, &openai_b64_json).unwrap(),
            ParsedImageOutcome::Bytes {
                bytes: png.to_vec(),
                mime_type: "image/png".to_string(),
            }
        );

        let openai_url_json = serde_json::to_vec(&json!({
            "data": [{ "url": "https://cdn.example.com/gen.png" }]
        }))
        .unwrap();
        assert_eq!(
            parse_image_response(ImageProvider::OpenAi, &openai_url_json).unwrap(),
            ParsedImageOutcome::DownloadUrl {
                url: "https://cdn.example.com/gen.png".to_string(),
                hinted_mime: None,
            }
        );

        let fal_data_uri = format!("data:image/webp;base64,{b64}");
        let fal_json = serde_json::to_vec(&json!({
            "images": [{ "url": fal_data_uri, "content_type": "image/webp" }]
        }))
        .unwrap();
        assert_eq!(
            parse_image_response(ImageProvider::FalAi, &fal_json).unwrap(),
            ParsedImageOutcome::Bytes {
                bytes: png.to_vec(),
                mime_type: "image/webp".to_string(),
            }
        );
    }
}
