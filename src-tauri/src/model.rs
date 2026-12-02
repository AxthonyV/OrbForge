//! Wire types shared with the React layer. Field names are camelCase on the JS side.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum QuestKind {
    Video,
    Play,
    Stream,
    Activity,
    Unknown,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum QuestState {
    Open,
    Enrolled,
    Running,
    Done,
    Claimed,
    Blocked,
    Expired,
    Queued,
    Stopped,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Quest {
    pub id: String,
    pub name: String,
    pub app: String,
    pub app_id: Option<String>,
    pub raw_type: String,
    pub kind: QuestKind,
    pub reward: String,
    pub reward_orbs: i64,
    pub target: f64,
    pub progress: f64,
    pub state: QuestState,
    pub expires_at: Option<String>,
    pub enrolled_at: Option<String>,
    /// RFC 3339 instant Discord recorded the reward claim, when there is one.
    /// Used to backfill the orb ledger at the real claim time, not at refresh.
    pub claimed_at: Option<String>,
    pub note: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Account {
    pub id: String,
    pub username: String,
    pub global_name: Option<String>,
    pub avatar_url: Option<String>,
    pub discriminator: Option<String>,
    pub token_masked: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectedToken {
    pub id: String,
    pub masked: String,
    pub source: String,
    pub valid: bool,
    pub account: Option<Account>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum EventLevel {
    Info,
    Warn,
    Error,
    Success,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityEvent {
    pub id: i64,
    pub ts: f64,
    pub level: EventLevel,
    pub kind: String,
    pub title: String,
    pub detail: Option<String>,
    pub quest_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StatPoint {
    pub day: String,
    pub orbs: i64,
    pub quests: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Stats {
    pub orbs_total: i64,
    pub quests_completed: i64,
    pub session_seconds: i64,
    pub history: Vec<StatPoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub auto_enroll: bool,
    pub auto_claim: bool,
    pub auto_start: bool,
    pub desktop_notifications: bool,
    pub video_interval_sec: u32,
    pub play_interval_sec: u32,
    pub launch_on_startup: bool,
    pub minimize_to_tray: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            auto_enroll: true,
            auto_claim: true,
            auto_start: false,
            desktop_notifications: false,
            video_interval_sec: 5,
            play_interval_sec: 30,
            launch_on_startup: false,
            minimize_to_tray: false,
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Connection {
    Connected,
    Linking,
    Rest,
    Disconnected,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BootState {
    pub account: Option<Account>,
    pub quests: Vec<Quest>,
    pub stats: Stats,
    pub activity: Vec<ActivityEvent>,
    pub settings: Settings,
    pub connection: Connection,
    pub clients_found: usize,
    pub db_path: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunnerProgress {
    pub quest_id: String,
    pub state: QuestState,
    pub progress: f64,
    pub text: String,
    pub eta_seconds: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionEvent {
    pub state: Connection,
    pub detail: String,
}
