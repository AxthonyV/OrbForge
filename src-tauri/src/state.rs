//! Shared application state behind one mutex.

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, AtomicI64};
use std::sync::Arc;

use serde_json::Value;
use tokio::sync::Mutex;

use crate::db::Db;
use crate::discord::api::Api;
use crate::model::{Account, Quest, Settings};

pub struct LiveSession {
    pub account: Account,
    pub api: Arc<Api>,
    pub gateway_stop: Option<Arc<AtomicBool>>,
    pub started_at: f64,
    pub raw_quests: HashMap<String, Value>,
    pub quests: Vec<Quest>,
}

pub struct AppState {
    pub db: Arc<Db>,
    pub session: Mutex<Option<LiveSession>>,
    pub runners: Mutex<HashMap<String, Arc<AtomicBool>>>,
    pub settings: Mutex<Settings>,
    pub detected: Mutex<HashMap<String, String>>,
    /// Mirror of `Settings::minimize_to_tray` that the window-event handler can
    /// read without awaiting the async mutex.
    pub tray_on_close: Arc<AtomicBool>,
    /// Unix seconds the linked session began, or 0 when nothing is linked. The
    /// exit handler cannot await the async session mutex, so the start time
    /// lives here where it can be read synchronously and flushed once.
    pub session_start: Arc<AtomicI64>,
}

impl AppState {
    pub fn new(db: Db) -> Self {
        let settings = db.load_settings();
        Self {
            db: Arc::new(db),
            session: Mutex::new(None),
            runners: Mutex::new(HashMap::new()),
            settings: Mutex::new(settings.clone()),
            detected: Mutex::new(HashMap::new()),
            tray_on_close: Arc::new(AtomicBool::new(settings.minimize_to_tray)),
            session_start: Arc::new(AtomicI64::new(0)),
        }
    }

    pub async fn stop_runners(&self) {
        let mut runners = self.runners.lock().await;
        for flag in runners.values() {
            flag.store(true, std::sync::atomic::Ordering::Relaxed);
        }
        runners.clear();
    }
}
