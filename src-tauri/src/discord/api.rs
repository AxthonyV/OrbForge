//! REST surface for the quest endpoints.
//!
//! Every call is serialised through one mutex and spaced by a random gap, the
//! way a person clicking through the client would look. 429s are honoured with
//! the server's own `retry_after` plus jitter instead of a fixed backoff.

use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use rand::Rng;
use reqwest::header::{HeaderMap, HeaderName, HeaderValue};
use reqwest::{Client, Method};
use serde_json::{json, Value};
use tokio::sync::Mutex;

use super::fingerprint::{headers, Fingerprint};

pub const API_BASE: &str = "https://discord.com/api/v10";

pub struct Api {
    client: Client,
    token: String,
    base: String,
    gate: Mutex<Instant>,
    pub calls: AtomicU64,
    pub limited: AtomicU64,
}

pub struct Response {
    pub status: u16,
    pub body: Value,
}

impl Response {
    pub fn ok(&self) -> bool {
        matches!(self.status, 200 | 201 | 204)
    }

    pub fn rejected_token(&self) -> bool {
        self.status == 401
    }

    pub fn summary(&self) -> String {
        let text = serde_json::to_string(&self.body).unwrap_or_default();
        let trimmed: String = text.chars().take(180).collect();
        format!("HTTP {} · {}", self.status, trimmed)
    }
}

impl Api {
    pub fn new(token: impl Into<String>, fp: Fingerprint) -> Arc<Self> {
        let mut map = HeaderMap::new();
        for (name, value) in headers("", &fp) {
            if name == "Authorization" {
                continue;
            }
            if let (Ok(name), Ok(value)) =
                (HeaderName::from_bytes(name.as_bytes()), HeaderValue::from_str(&value))
            {
                map.insert(name, value);
            }
        }
        let client = Client::builder()
            .default_headers(map)
            .timeout(Duration::from_secs(20))
            .gzip(true)
            .build()
            .unwrap_or_else(|_| Client::new());
        Arc::new(Self {
            client,
            token: token.into(),
            base: API_BASE.to_string(),
            gate: Mutex::new(Instant::now() - Duration::from_secs(2)),
            calls: AtomicU64::new(0),
            limited: AtomicU64::new(0),
        })
    }

    async fn pace(&self, spaced: bool) {
        let mut last = self.gate.lock().await;
        if spaced {
            let gap = rand::thread_rng().gen_range(0.45..1.15);
            let target = *last + Duration::from_secs_f64(gap);
            let now = Instant::now();
            if target > now {
                tokio::time::sleep(target - now).await;
            }
        }
        *last = Instant::now();
    }

    async fn call(&self, method: Method, path: &str, payload: Option<Value>, spaced: bool) -> Response {
        let url = format!("{}{}", self.base, path);

        for attempt in 0..3 {
            self.pace(spaced).await;
            let mut request = self
                .client
                .request(method.clone(), &url)
                .header("Authorization", &self.token);

            if let Some(body) = &payload {
                request = request.json(body);
            }

            let response = match request.send().await {
                Ok(response) => response,
                Err(err) => {
                    return Response {
                        status: 0,
                        body: json!({ "error": truncate(&err.to_string(), 160) }),
                    }
                }
            };

            self.calls.fetch_add(1, Ordering::Relaxed);
            let status = response.status().as_u16();
            let text = response.text().await.unwrap_or_default();
            let body: Value = serde_json::from_str(&text)
                .unwrap_or_else(|_| json!({ "raw": truncate(&text, 300) }));

            if status != 429 {
                return Response { status, body };
            }

            self.limited.fetch_add(1, Ordering::Relaxed);
            if attempt == 2 {
                return Response { status, body };
            }
            let wait = body
                .get("retry_after")
                .and_then(Value::as_f64)
                .unwrap_or(2.0)
                .clamp(0.5, 30.0);
            let jitter = rand::thread_rng().gen_range(0.4..1.6);
            tokio::time::sleep(Duration::from_secs_f64(wait + jitter)).await;
        }

        Response { status: 429, body: json!({ "error": "rate limited" }) }
    }

    pub async fn me(&self) -> Response {
        self.call(Method::GET, "/users/@me", None, true).await
    }

    pub async fn quests(&self) -> Response {
        self.call(Method::GET, "/quests/@me", None, true).await
    }

    pub async fn enroll(&self, quest: &Value) -> Response {
        let id = quest.get("id").and_then(Value::as_str).unwrap_or_default();
        let tasks = quest
            .pointer("/config/task_config_v2/tasks")
            .cloned()
            .unwrap_or_else(|| json!({}));
        let mobile = tasks.get("WATCH_VIDEO_ON_MOBILE").is_some()
            && tasks.get("WATCH_VIDEO").is_none();
        let payload = json!({
            "location": if mobile { 12 } else { 11 },
            "is_targeted": false,
            "metadata_sealed": Value::Null,
            "traffic_metadata_raw": quest.get("traffic_metadata_raw").cloned().unwrap_or(Value::Null),
            "traffic_metadata_sealed": quest.get("traffic_metadata_sealed").cloned().unwrap_or(Value::Null),
        });
        self.call(Method::POST, &format!("/quests/{id}/enroll"), Some(payload), true).await
    }

    pub async fn video_progress(&self, quest_id: &str, timestamp: f64) -> Response {
        let payload = json!({ "timestamp": round3(timestamp) });
        self.call(Method::POST, &format!("/quests/{quest_id}/video-progress"), Some(payload), false)
            .await
    }

    pub async fn heartbeat(&self, quest_id: &str, application_id: Option<&str>, terminal: bool) -> Response {
        let mut payload = json!({ "terminal": terminal });
        if let Some(app) = application_id {
            payload["application_id"] = json!(app);
        }
        self.call(Method::POST, &format!("/quests/{quest_id}/heartbeat"), Some(payload), false)
            .await
    }

    pub async fn claim(&self, quest: &Value) -> Response {
        let id = quest.get("id").and_then(Value::as_str).unwrap_or_default();
        let platform = quest
            .pointer("/config/rewards_config/platforms/0")
            .and_then(Value::as_i64)
            .unwrap_or(1);
        let mut payload = json!({
            "platform": platform,
            "location": 11,
            "is_targeted": false,
            "metadata_raw": Value::Null,
            "metadata_sealed": Value::Null,
        });
        for key in ["traffic_metadata_raw", "traffic_metadata_sealed"] {
            if let Some(value) = quest.get(key) {
                if !value.is_null() {
                    payload[key] = value.clone();
                }
            }
        }
        self.call(Method::POST, &format!("/quests/{id}/claim-reward"), Some(payload), true).await
    }
}

fn round3(value: f64) -> f64 {
    (value * 1000.0).round() / 1000.0
}

fn truncate(text: &str, max: usize) -> String {
    text.chars().take(max).collect()
}
