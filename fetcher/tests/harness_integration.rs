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
