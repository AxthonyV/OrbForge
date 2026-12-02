//! Minimal Discord gateway client.
//!
//! A live gateway session keeps the REST fingerprint consistent with an
//! identified client. It is best-effort: if the socket will not stay up, the
//! app falls back to REST-only mode and the runners keep working.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use tokio::sync::Mutex;
use tokio_tungstenite::tungstenite::Message;

use super::fingerprint::Fingerprint;

const GATEWAY_URL: &str = "wss://gateway.discord.gg/?v=10&encoding=json";

pub type StateCallback = Arc<dyn Fn(&'static str, String) + Send + Sync>;

pub struct Gateway {
    token: String,
    fp: Fingerprint,
    stop: Arc<AtomicBool>,
    seq: Arc<Mutex<Option<i64>>>,
    on_state: StateCallback,
}

impl Gateway {
    pub fn new(token: String, fp: Fingerprint, on_state: StateCallback) -> Self {
        Self {
            token,
            fp,
            stop: Arc::new(AtomicBool::new(false)),
            seq: Arc::new(Mutex::new(None)),
            on_state,
        }
    }

    pub fn stop_flag(&self) -> Arc<AtomicBool> {
        self.stop.clone()
    }

    pub async fn run(self) {
        let mut backoff = 5u64;
        let mut failures = 0u32;

        while !self.stop.load(Ordering::Relaxed) {
            match self.connect_once().await {
                Ok(()) => {
                    failures = 0;
                    backoff = 5;
                }
                Err(detail) => {
                    if self.stop.load(Ordering::Relaxed) {
                        return;
                    }
                    failures += 1;
                    (self.on_state)("linking", detail);
                    if failures >= 4 {
                        (self.on_state)("rest", "gateway offline · REST mode".into());
                        return;
                    }
                    tokio::time::sleep(std::time::Duration::from_secs(backoff)).await;
                    backoff = (backoff * 2).min(30);
                }
            }
        }
    }

    async fn connect_once(&self) -> Result<(), String> {
        let (socket, _) = tokio_tungstenite::connect_async(GATEWAY_URL)
            .await
            .map_err(|err| format!("connect failed: {err}"))?;

        let (mut sink, mut stream) = socket.split();
        (self.on_state)("linking", "handshake".into());

        let hello = read_json(&mut stream).await?;
        let interval = hello
            .pointer("/d/heartbeat_interval")
            .and_then(Value::as_f64)
            .unwrap_or(41_250.0)
            / 1000.0;

        // Identify with the same properties the REST layer sends.
        let mut props = self.fp.properties();
        props["is_fast_connect"] = json!(false);
        props["gateway_connect_reasons"] = json!("AppSkeleton");

        let identify = json!({
            "op": 2,
            "d": {
                "token": self.token,
                "properties": props,
                "capabilities": 0,
                "presence": { "status": "online", "since": 0, "activities": [], "afk": false },
                "compress": false,
                "client_state": { "guild_versions": {} }
            }
        });
        sink.send(Message::Text(identify.to_string()))
            .await
            .map_err(|err| format!("identify failed: {err}"))?;

        // Heartbeat loop runs on its own task and stops with the flag.
        let hb_stop = self.stop.clone();
        let hb_seq = self.seq.clone();
        let hb_sink = Arc::new(Mutex::new(sink));
        let sink_handle = hb_sink.clone();
        let hb = tokio::spawn(async move {
            loop {
                if hb_stop.load(Ordering::Relaxed) {
                    break;
                }
                let seq = *hb_seq.lock().await;
                let payload = json!({ "op": 1, "d": seq }).to_string();
                let mut guard = sink_handle.lock().await;
                if guard.send(Message::Text(payload)).await.is_err() {
                    break;
                }
                drop(guard);
                tokio::time::sleep(std::time::Duration::from_secs_f64(interval)).await;
            }
        });

        let mut ready = false;
        while !self.stop.load(Ordering::Relaxed) {
            let payload = match read_json(&mut stream).await {
                Ok(payload) => payload,
                Err(detail) => {
                    hb.abort();
                    return Err(detail);
                }
            };

            if let Some(seq) = payload.get("s").and_then(Value::as_i64) {
                *self.seq.lock().await = Some(seq);
            }

            match payload.get("op").and_then(Value::as_i64) {
                Some(0) => {
                    let event = payload.get("t").and_then(Value::as_str).unwrap_or("");
                    if event == "READY" && !ready {
                        ready = true;
                        (self.on_state)("connected", "gateway ready".into());
                    }
                }
                Some(11) => {}
                Some(7) => {
                    hb.abort();
                    return Err("server requested reconnect".into());
                }
                Some(9) => {
                    hb.abort();
                    return Err("invalid session".into());
                }
                _ => {}
            }
        }

        hb.abort();
        Ok(())
    }
}

async fn read_json<S>(stream: &mut S) -> Result<Value, String>
where
    S: StreamExt<Item = Result<Message, tokio_tungstenite::tungstenite::Error>> + Unpin,
{
    loop {
        match stream.next().await {
            Some(Ok(Message::Text(text))) => {
                return serde_json::from_str(&text).map_err(|err| format!("bad frame: {err}"))
            }
            Some(Ok(Message::Binary(bytes))) => {
                return serde_json::from_slice(&bytes).map_err(|err| format!("bad frame: {err}"))
            }
            Some(Ok(Message::Ping(_))) | Some(Ok(Message::Pong(_))) => continue,
            Some(Ok(Message::Close(_))) => return Err("closed by server".into()),
            Some(Ok(_)) => continue,
            Some(Err(err)) => return Err(format!("socket error: {err}")),
            None => return Err("stream ended".into()),
        }
    }
}
