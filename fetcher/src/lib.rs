pub mod archive;
pub mod client;
pub mod detect;
pub mod image;
pub mod protocol;
pub mod router;
pub mod selfupdate;

use client::FetcherClient;
use protocol::{parse_request, Response, ResponseData};

/// Parses a single JSON request string, executes it, and returns the protocol v1 response.
pub async fn handle_json_request(input: &str) -> Response<ResponseData> {
    let request = match parse_request(input) {
        Ok(req) => req,
        Err((op, err)) => return Response::err(op, err),
    };

    match FetcherClient::from_env() {
        Ok(client) => client.execute(request).await,
        Err(err) => Response::err(request.op_name(), err),
    }
}
