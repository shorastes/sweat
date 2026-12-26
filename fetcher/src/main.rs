use std::io::{self, Read, Write};
use std::process::ExitCode;

use sweat_fetcher::handle_json_request;
use sweat_fetcher::protocol::{FetcherError, Response, ResponseData};

#[tokio::main]
async fn main() -> ExitCode {
    let mut input = String::new();
    if let Err(err) = io::stdin().read_to_string(&mut input) {
        eprintln!("sweat-fetcher: fatal stdin read error: {err}");
        let resp = Response::err(
            "unknown",
            FetcherError::IoError(format!("failed reading UTF-8 request from stdin: {err}")),
        );
        let _ = write_response_line(&resp);
        return ExitCode::from(1);
    }

    let response = handle_json_request(&input).await;

    if let Err(err) = write_response_line(&response) {
        eprintln!("sweat-fetcher: fatal stdout write error: {err}");
        return ExitCode::from(1);
    }

    ExitCode::SUCCESS
}

fn write_response_line(resp: &Response<ResponseData>) -> io::Result<()> {
    let line = serde_json::to_string(resp).map_err(io::Error::other)?;
    let mut stdout = io::stdout().lock();
    stdout.write_all(line.as_bytes())?;
    stdout.write_all(b"\n")?;
    stdout.flush()
}
