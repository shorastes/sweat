use std::io::Write;
use std::process::{Command, Stdio};

use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

async fn read_request(sock: &mut tokio::net::TcpStream) -> (String, String) {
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
    (
        String::from_utf8_lossy(&buf[..end]).to_string(),
        String::from_utf8_lossy(&buf[end..]).to_string(),
    )
}

fn run_fetcher_bin(stdin_json: &str, extra_env: Option<(&str, &str)>) -> serde_json::Value {
    let bin = env!("CARGO_BIN_EXE_sweat-fetcher");
    let mut cmd = Command::new(bin);
    cmd.stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    if let Some((k, v)) = extra_env {
        cmd.env(k, v);
    }

    let mut child = cmd.spawn().expect("failed to spawn sweat-fetcher");
    child
        .stdin
        .as_mut()
        .unwrap()
        .write_all(stdin_json.as_bytes())
        .unwrap();
    let out = child.wait_with_output().unwrap();
    assert!(
        out.status.success(),
        "sweat-fetcher must exit 0 on structured JSON responses; stderr={}",
        String::from_utf8_lossy(&out.stderr)
    );

    let stdout = String::from_utf8(out.stdout).unwrap();
    assert_eq!(stdout.lines().count(), 1, "stdout must be a single line");
    if let Some((_, secret)) = extra_env {
        assert!(
            !stdout.contains(secret),
            "API key secret must NEVER appear in stdout JSON"
        );
    }
    serde_json::from_str(stdout.trim()).expect("stdout must be valid JSON")
}

#[tokio::test]
async fn binary_probe_router_and_chat_completion_end_to_end() {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();

    let server = tokio::spawn(async move {
        // 1. probe_router -> GET /v1/models
        let (mut sock1, _) = listener.accept().await.unwrap();
        let (h1, _) = read_request(&mut sock1).await;
        assert!(h1.starts_with("GET /v1/models "));
        assert!(h1.to_ascii_lowercase().contains("authorization: bearer super-secret-harness-key"));
        let probe_body = r#"{"data":[{"id":"deepseek-chat"},{"id":"qwen-2.5-coder"}]}"#;
        let resp1 = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            probe_body.len(),
            probe_body
        );
        sock1.write_all(resp1.as_bytes()).await.unwrap();
        drop(sock1);

        // 2. chat_completion -> POST /v1/chat/completions
        let (mut sock2, _) = listener.accept().await.unwrap();
        let (h2, body2) = read_request(&mut sock2).await;
        assert!(h2.starts_with("POST /v1/chat/completions "));
        assert!(h2.to_ascii_lowercase().contains("authorization: bearer super-secret-harness-key"));
        let parsed_req: serde_json::Value = serde_json::from_str(&body2).unwrap();
        assert_eq!(parsed_req["model"], "deepseek-chat");
        let chat_body = r#"{"model":"deepseek-chat","choices":[{"message":{"role":"assistant","content":"42"},"finish_reason":"stop"}],"usage":{"prompt_tokens":11,"completion_tokens":1,"total_tokens":12}}"#;
        let resp2 = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            chat_body.len(),
            chat_body
        );
        sock2.write_all(resp2.as_bytes()).await.unwrap();
        drop(sock2);

        // 3. chat_completion -> HTTP 402 PAYMENT_REQUIRED failover signal
        let (mut sock3, _) = listener.accept().await.unwrap();
        let _ = read_request(&mut sock3).await;
        let err_body = r#"{"error":{"message":"out of credits"}}"#;
        let resp3 = format!(
            "HTTP/1.1 402 Payment Required\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            err_body.len(),
            err_body
        );
        sock3.write_all(resp3.as_bytes()).await.unwrap();
    });

    let probe_req = format!(
        r#"{{"protocol":1,"op":"probe_router","base_url":"http://{addr}","api_key_env":"CUSTOM_ROUTER_KEY"}}"#
    );
    let probe_resp = tokio::task::spawn_blocking(move || {
        run_fetcher_bin(
            &probe_req,
            Some(("CUSTOM_ROUTER_KEY", "super-secret-harness-key")),
        )
    })
    .await
    .unwrap();

    assert_eq!(probe_resp["protocol"], 1);
    assert_eq!(probe_resp["ok"], true);
    assert_eq!(probe_resp["op"], "probe_router");
    assert_eq!(probe_resp["data"]["provider_format"], "openai");
    assert_eq!(probe_resp["data"]["model_count"], 2);
    assert_eq!(probe_resp["data"]["models"][0], "deepseek-chat");
    assert!(probe_resp["error"].is_null());

    let chat_req = format!(
        r#"{{"protocol":1,"op":"chat_completion","base_url":"http://{addr}","api_key_env":"CUSTOM_ROUTER_KEY","model":"deepseek-chat","system_prompt":"Be concise","prompt":"Answer?","max_tokens":32,"temperature":0.1}}"#
    );
    let chat_resp = tokio::task::spawn_blocking(move || {
        run_fetcher_bin(
            &chat_req,
            Some(("CUSTOM_ROUTER_KEY", "super-secret-harness-key")),
        )
    })
    .await
    .unwrap();

    assert_eq!(chat_resp["protocol"], 1);
    assert_eq!(chat_resp["ok"], true);
    assert_eq!(chat_resp["op"], "chat_completion");
    assert_eq!(chat_resp["data"]["model"], "deepseek-chat");
    assert_eq!(chat_resp["data"]["content"], "42");
    assert_eq!(chat_resp["data"]["finish_reason"], "stop");
    assert_eq!(chat_resp["data"]["total_tokens"], 12);
    assert!(chat_resp["error"].is_null());

    let failover_req = format!(
        r#"{{"protocol":1,"op":"chat_completion","base_url":"http://{addr}","api_key_env":"CUSTOM_ROUTER_KEY","model":"deepseek-chat","prompt":"Failover test"}}"#
    );
    let failover_resp = tokio::task::spawn_blocking(move || {
        run_fetcher_bin(
            &failover_req,
            Some(("CUSTOM_ROUTER_KEY", "super-secret-harness-key")),
        )
    })
    .await
    .unwrap();

    assert_eq!(failover_resp["ok"], false);
    assert_eq!(failover_resp["op"], "chat_completion");
    assert_eq!(failover_resp["error"]["code"], "PAYMENT_REQUIRED");
    assert_eq!(failover_resp["error"]["http_status"], 402);
    assert_eq!(failover_resp["error"]["retryable"], true);

    server.await.unwrap();
}

#[test]
fn binary_rejects_raw_api_key_in_json_with_exit_zero() {
    let bad_req = r#"{"protocol":1,"op":"probe_router","base_url":"https://api.example.com","api_key":"sk-do-not-accept"}"#;
    let resp = run_fetcher_bin(bad_req, None);
    assert_eq!(resp["protocol"], 1);
    assert_eq!(resp["ok"], false);
    assert_eq!(resp["op"], "probe_router");
    assert_eq!(resp["error"]["code"], "INVALID_REQUEST");
    assert!(
        !resp.to_string().contains("sk-do-not-accept"),
        "rejected secret must never be echoed back"
    );
}

#[tokio::test]
async fn binary_generate_image_end_to_end_and_error_mapping() {
    let png_bytes = b"\x89PNG\r\n\x1a\nBINARY_INTEGRATION_IMG".to_vec();
    let encoded_png = {
        const TABLE: &[u8; 64] =
            b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut out = String::new();
        for chunk in png_bytes.chunks(3) {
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
    };

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();

    let server = tokio::spawn(async move {
        // 1. Gemini Imagen predict success
        let (mut sock1, _) = listener.accept().await.unwrap();
        let (h1, body1) = read_request(&mut sock1).await;
        assert!(h1.starts_with("POST /v1beta/models/imagen-3.0-generate-002:predict "));
        assert!(h1
            .to_ascii_lowercase()
            .contains("x-goog-api-key: super-secret-gemini-key"));
        let req1: serde_json::Value = serde_json::from_str(&body1).unwrap();
        assert_eq!(req1["instances"][0]["prompt"], "Dark architecture diagram");
        assert_eq!(req1["parameters"]["aspectRatio"], "16:9");

        let resp1_body = format!(
            r#"{{"predictions":[{{"bytesBase64Encoded":"{encoded_png}","mimeType":"image/png"}}]}}"#
        );
        let resp1 = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            resp1_body.len(),
            resp1_body
        );
        sock1.write_all(resp1.as_bytes()).await.unwrap();
        drop(sock1);

        // 2. fal-ai HTTP 429 RATE_LIMITED
        let (mut sock2, _) = listener.accept().await.unwrap();
        let (h2, _) = read_request(&mut sock2).await;
        assert!(h2.starts_with("POST /fal-ai/flux/schnell "));
        assert!(h2
            .to_ascii_lowercase()
            .contains("authorization: key super-secret-fal-key"));
        let err_body = r#"{"detail":"rate limit exceeded"}"#;
        let resp2 = format!(
            "HTTP/1.1 429 Too Many Requests\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            err_body.len(),
            err_body
        );
        sock2.write_all(resp2.as_bytes()).await.unwrap();
    });

    let out_dir = std::env::temp_dir().join(format!(
        "sweat_fetcher_img_bin_test_{}",
        std::process::id()
    ));
    let _ = std::fs::remove_dir_all(&out_dir);
    let out_file = out_dir.join("assets").join("diagram.png");
    let out_file_str = out_file.to_string_lossy().replace('\\', "/");

    let gemini_req = serde_json::json!({
        "protocol": 1,
        "op": "generate_image",
        "provider": "gemini",
        "base_url": format!("http://{addr}"),
        "model": "imagen-3.0-generate-002",
        "api_key_env": "GEMINI_API_KEY",
        "prompt": "Dark architecture diagram",
        "aspect_ratio": "16:9",
        "output_path": out_file_str,
    })
    .to_string();

    let gemini_resp = tokio::task::spawn_blocking(move || {
        run_fetcher_bin(
            &gemini_req,
            Some(("GEMINI_API_KEY", "super-secret-gemini-key")),
        )
    })
    .await
    .unwrap();

    assert_eq!(gemini_resp["protocol"], 1);
    assert_eq!(gemini_resp["ok"], true);
    assert_eq!(gemini_resp["op"], "generate_image");
    assert_eq!(gemini_resp["data"]["provider"], "gemini");
    assert_eq!(gemini_resp["data"]["model"], "imagen-3.0-generate-002");
    assert_eq!(gemini_resp["data"]["mime_type"], "image/png");
    assert_eq!(gemini_resp["data"]["bytes"], png_bytes.len() as u64);
    assert_eq!(gemini_resp["data"]["sha256"].as_str().unwrap().len(), 64);
    assert!(gemini_resp["error"].is_null());
    assert_eq!(std::fs::read(&out_file).unwrap(), png_bytes);

    let fal_out = out_dir.join("fal_should_not_exist.png");
    let fal_req = serde_json::json!({
        "protocol": 1,
        "op": "generate_image",
        "provider": "fal-ai",
        "base_url": format!("http://{addr}"),
        "model": "fal-ai/flux/schnell",
        "api_key_env": "FAL_KEY",
        "prompt": "Rate limit test",
        "aspect_ratio": "16:9",
        "output_path": fal_out.to_string_lossy().replace('\\', "/"),
    })
    .to_string();

    let fal_resp = tokio::task::spawn_blocking(move || {
        run_fetcher_bin(&fal_req, Some(("FAL_KEY", "super-secret-fal-key")))
    })
    .await
    .unwrap();

    assert_eq!(fal_resp["ok"], false);
    assert_eq!(fal_resp["op"], "generate_image");
    assert_eq!(fal_resp["error"]["code"], "RATE_LIMITED");
    assert_eq!(fal_resp["error"]["http_status"], 429);
    assert_eq!(fal_resp["error"]["retryable"], true);
    assert!(!fal_out.exists());

    let _ = std::fs::remove_dir_all(&out_dir);
    server.await.unwrap();
}

#[test]
fn binary_generate_image_rejects_inline_secrets_and_path_traversal() {
    let secret_req = r#"{"protocol":1,"op":"generate_image","provider":"gemini","model":"imagen-3.0-generate-002","api_key":"AIza-inline-secret","prompt":"test","output_path":"C:/tmp/a.png"}"#;
    let resp = run_fetcher_bin(secret_req, None);
    assert_eq!(resp["protocol"], 1);
    assert_eq!(resp["ok"], false);
    assert_eq!(resp["op"], "generate_image");
    assert_eq!(resp["error"]["code"], "INVALID_REQUEST");
    assert!(!resp.to_string().contains("AIza-inline-secret"));

    let traversal_req = r#"{"protocol":1,"op":"generate_image","provider":"openai","model":"dall-e-3","api_key_env":"OPENAI_API_KEY","prompt":"test","output_path":"C:/safe/../escape.png"}"#;
    let resp2 = run_fetcher_bin(traversal_req, None);
    assert_eq!(resp2["ok"], false);
    assert_eq!(resp2["op"], "generate_image");
    assert_eq!(resp2["error"]["code"], "INVALID_REQUEST");
}
