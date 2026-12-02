//! The Tauri command surface. Every command is async and returns a typed result.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

use serde_json::Value;
use tauri::{AppHandle, Emitter, State};

use crate::discord::api::Api;
use crate::discord::fingerprint::Fingerprint;
use crate::discord::gateway::Gateway;
use crate::discord::quest;
use crate::discord::runner::{Runner, RunnerEvent};
use crate::discord::token;
use crate::model::{
    Account, ActivityEvent, BootState, Connection, ConnectionEvent, DetectedToken, Quest,
    QuestState, Settings, Stats,
};
use crate::state::{AppState, LiveSession};

pub const REPO_URL: &str = "https://github.com/AxthonyV/OrbForge";
/// Widest window the statistics panel offers. It slices down to 7 or 14 days
/// client-side, so the payload always carries the full 30.
pub const STATS_WINDOW_DAYS: i64 = 30;

fn avatar_url(id: &str, hash: Option<&str>) -> Option<String> {
    let hash = hash?;
    let ext = if hash.starts_with("a_") { "gif" } else { "png" };
    Some(format!("https://cdn.discordapp.com/avatars/{id}/{hash}.{ext}?size=128"))
}

/// The avatar is fetched once and inlined as a data URL. WebView2's CSP and the
/// CDN's hotlink rules disagree often enough that linking the CDN directly left
/// a broken-image glyph in the account card; bytes cannot be blocked that way.
async fn inline_avatar(url: Option<String>) -> Option<String> {
    let url = url?;
    let response = reqwest::Client::new().get(&url).send().await.ok()?;
    if !response.status().is_success() {
        return None;
    }
    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("image/png")
        .to_string();
    let bytes = response.bytes().await.ok()?;
    // A 128 px avatar is a few KB; anything larger is not an avatar.
    if bytes.len() > 512 * 1024 {
        return None;
    }
    use base64::Engine;
    let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
    Some(format!("data:{content_type};base64,{encoded}"))
}

async fn account_from_me(body: &Value, masked: String) -> Account {
    let id = body.get("id").and_then(Value::as_str).unwrap_or_default().to_string();
    let hash = body.get("avatar").and_then(Value::as_str);
    let avatar_url = inline_avatar(avatar_url(&id, hash)).await;
    Account {
        avatar_url,
        id,
        username: body
            .get("username")
            .and_then(Value::as_str)
            .unwrap_or("unknown")
            .to_string(),
        global_name: body.get("global_name").and_then(Value::as_str).map(str::to_string),
        discriminator: body.get("discriminator").and_then(Value::as_str).map(str::to_string),
        token_masked: masked,
    }
}

#[tauri::command]
pub async fn boot(app: AppHandle, state: State<'_, AppState>) -> Result<BootState, String> {
    let settings = state.settings.lock().await.clone();
    // The cached board is the only record of claims made before this build or in
    // the Discord client, so the ledger is seeded from it before stats are read.
    state.db.backfill_orbs_from_quests();
    let stats = state.db.stats(STATS_WINDOW_DAYS);
    let activity = state.db.recent_events(120).unwrap_or_default();
    let clients_found = token::client_roots().len();

    // A dev-server reload re-runs this command while the Rust process keeps its
    // session alive, so boot reports the linked account instead of forgetting it.
    let (account, quests) = {
        let session = state.session.lock().await;
        match session.as_ref() {
            Some(live) => (Some(live.account.clone()), live.quests.clone()),
            None => (None, state.db.load_quests().unwrap_or_default()),
        }
    };
    let connection = if account.is_some() {
        Connection::Connected
    } else {
        Connection::Disconnected
    };

    let _ = app.emit("orbforge://stats", &stats);

    Ok(BootState {
        account,
        quests,
        stats,
        activity,
        settings,
        connection,
        clients_found,
        db_path: state.db.path(),
    })
}

#[tauri::command]
pub async fn scan_tokens(state: State<'_, AppState>) -> Result<Vec<DetectedToken>, String> {
    let found = tauri::async_runtime::spawn_blocking(token::scan)
        .await
        .map_err(|err| format!("scan failed: {err}"))?;

    let mut detected = state.detected.lock().await;
    detected.clear();

    let mut out = Vec::with_capacity(found.len());
    for entry in found {
        let id = token::hash_id(&entry.token);
        let masked = token::mask(&entry.token);
        detected.insert(id.clone(), entry.token.clone());

        // A live check so the UI can mark dead sessions before the user picks one.
        let api = Api::new(entry.token.clone(), Fingerprint::default());
        let (valid, account) = match api.me().await {
            response if response.status == 200 => {
                (true, Some(account_from_me(&response.body, masked.clone()).await))
            }
            _ => (false, None),
        };

        out.push(DetectedToken { id, masked, source: entry.source, valid, account });
    }

    Ok(out)
}

#[tauri::command]
pub async fn connect_account(
    app: AppHandle,
    state: State<'_, AppState>,
    token_id: String,
) -> Result<Account, String> {
    let token_value = {
        let detected = state.detected.lock().await;
        detected
            .get(&token_id)
            .cloned()
            .ok_or_else(|| "session expired · scan again".to_string())?
    };

    let fp = Fingerprint::default();
    let api = Api::new(token_value.clone(), fp.clone());

    let me = api.me().await;
    if me.status != 200 {
        return Err(format!("token rejected · {}", me.summary()));
    }

    let account = account_from_me(&me.body, token::mask(&token_value)).await;

    // Gateway runs best-effort; the runners do not depend on it.
    let handle = app.clone();
    let callback: Arc<dyn Fn(&'static str, String) + Send + Sync> = Arc::new(move |state_key, detail| {
        let connection = match state_key {
            "connected" => Connection::Connected,
            "rest" => Connection::Rest,
            "linking" => Connection::Linking,
            _ => Connection::Disconnected,
        };
        let _ = handle.emit(
            "orbforge://connection",
            ConnectionEvent { state: connection, detail },
        );
    });

    let gateway = Gateway::new(token_value.clone(), fp.clone(), callback);
    let gateway_stop = gateway.stop_flag();
    tauri::async_runtime::spawn(gateway.run());

    let started_at = chrono::Utc::now().timestamp() as f64;

    {
        // Runners hold the previous token. Switching accounts mid-run would keep
        // ticking quests against the old profile, so they are stopped first.
        state.stop_runners().await;

        let mut session = state.session.lock().await;
        if let Some(previous) = session.take() {
            if let Some(flag) = previous.gateway_stop {
                flag.store(true, Ordering::Relaxed);
            }
            let seconds = (chrono::Utc::now().timestamp() as f64 - previous.started_at) as i64;
            if seconds > 0 {
                state.db.record_session(previous.started_at, seconds);
            }
        }
        *session = Some(LiveSession {
            account: account.clone(),
            api,
            gateway_stop: Some(gateway_stop),
            started_at,
            raw_quests: Default::default(),
            quests: Vec::new(),
        });
    }
    state.session_start.store(started_at as i64, Ordering::Relaxed);

    let event = state
        .db
        .log_event(crate::model::EventLevel::Success, "account", "Account linked", Some(&format!("@{}", account.username)), None)
        .ok();
    if let Some(event) = event {
        let _ = app.emit("orbforge://activity", event);
    }

    Ok(account)
}

#[tauri::command]
pub async fn disconnect_account(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    state.stop_runners().await;
    let mut session = state.session.lock().await;
    if let Some(previous) = session.take() {
        if let Some(flag) = previous.gateway_stop {
            flag.store(true, Ordering::Relaxed);
        }
        let seconds = (chrono::Utc::now().timestamp() as f64 - previous.started_at) as i64;
        if seconds > 0 {
            state.db.record_session(previous.started_at, seconds);
        }
    }
    drop(session);
    state.session_start.store(0, Ordering::Relaxed);
    let _ = app.emit(
        "orbforge://connection",
        ConnectionEvent { state: Connection::Disconnected, detail: "unlinked".into() },
    );
    Ok(())
}

#[tauri::command]
pub async fn fetch_quests(app: AppHandle, state: State<'_, AppState>) -> Result<Vec<Quest>, String> {
    let api = {
        let session = state.session.lock().await;
        session.as_ref().map(|s| s.api.clone())
    };
    let Some(api) = api else {
        return Err("no account linked".into());
    };

    let response = api.quests().await;
    if response.status == 401 {
        return Err("token rejected · link the account again".into());
    }
    if !response.ok() {
        return Err(format!("quest board unavailable · {}", response.summary()));
    }

    let raw_list = response
        .body
        .get("quests")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    let mut cards = Vec::with_capacity(raw_list.len());
    let mut raw_map = std::collections::HashMap::new();

    for raw in &raw_list {
        let card = quest::to_quest(raw);
        if let Some(id) = raw.get("id").and_then(Value::as_str) {
            raw_map.insert(id.to_string(), raw.clone());
        }
        // A failed cache write must not hide the quest: the board is the source
        // of truth for this response, the database is only a cache.
        if state.db.upsert_quest(&card).is_err() {
            let _ = state.db.log_event(
                crate::model::EventLevel::Warn,
                "cache",
                &format!("Could not cache · {}", card.name),
                Some("the board still shows it"),
                Some(&card.id),
            );
        }
        cards.push(card);
    }

    let settings = state.settings.lock().await.clone();
    let mut auto_enrolled = Vec::new();

    // Auto-enroll runs only for quests that are still open, and never blocks the
    // board response: failures are logged and the card keeps its real state.
    if settings.auto_enroll {
        for card in cards.iter_mut() {
            if card.state != QuestState::Open {
                continue;
            }
            if let Some(raw) = raw_map.get(&card.id) {
                let response = api.enroll(raw).await;
                if response.ok() {
                    if let Some(fresh) = response.body.get("quest") {
                        *card = quest::to_quest(fresh);
                        let _ = state.db.upsert_quest(card);
                    } else {
                        card.state = QuestState::Enrolled;
                        let _ = state.db.upsert_quest(card);
                    }
                    auto_enrolled.push(card.name.clone());
                } else {
                    let _ = state.db.log_event(
                        crate::model::EventLevel::Warn,
                        "enroll",
                        &format!("Enroll refused · {}", card.name),
                        Some(&response.summary()),
                        Some(&card.id),
                    );
                }
            }
        }
    }

    if !auto_enrolled.is_empty() {
        if let Ok(event) = state.db.log_event(
            crate::model::EventLevel::Info,
            "enroll",
            &format!("Enrolled {} quest{}", auto_enrolled.len(), if auto_enrolled.len() == 1 { "" } else { "s" }),
            Some(&auto_enrolled.join(", ")),
            None,
        ) {
            let _ = app.emit("orbforge://activity", event);
        }
    }

    {
        let mut session = state.session.lock().await;
        if let Some(live) = session.as_mut() {
            live.raw_quests = raw_map;
            live.quests = cards.clone();
        }
    }

    // Auto-run is a stored preference the board actually honours: every eligible
    // quest gets a runner as soon as it appears, and an already-active runner is
    // left alone rather than restarted.
    if settings.auto_start {
        let claim_after = settings.auto_claim;
        for card in &cards {
            let eligible = matches!(
                card.state,
                QuestState::Open | QuestState::Enrolled | QuestState::Stopped | QuestState::Queued
            ) && matches!(
                card.kind,
                crate::model::QuestKind::Video | crate::model::QuestKind::Play
            );
            if eligible {
                let _ = start_runner(app.clone(), state.clone(), card.id.clone(), claim_after).await;
            }
        }
    }

    // Rewards claimed outside OrbForge still count. Discord reports claimed_at
    // on the quest, so the board backfills the ledger on every refresh.
    let recovered = state.db.reconcile_claims(&cards);
    if recovered > 0 {
        if let Ok(event) = state.db.log_event(
            crate::model::EventLevel::Success,
            "claim",
            &format!(
                "Recovered {recovered} reward{} claimed outside OrbForge",
                if recovered == 1 { "" } else { "s" }
            ),
            Some("synced from the quest board"),
            None,
        ) {
            let _ = app.emit("orbforge://activity", event);
        }
    }

    let stats = state.db.stats(STATS_WINDOW_DAYS);
    let _ = app.emit("orbforge://stats", &stats);

    Ok(cards)
}

async fn raw_quest(state: &State<'_, AppState>, quest_id: &str) -> Result<(Arc<Api>, Value), String> {
    let session = state.session.lock().await;
    let live = session.as_ref().ok_or_else(|| "no account linked".to_string())?;
    let raw = live
        .raw_quests
        .get(quest_id)
        .cloned()
        .ok_or_else(|| "quest not in the current board · refresh".to_string())?;
    Ok((live.api.clone(), raw))
}

#[tauri::command]
pub async fn enroll_quest(
    state: State<'_, AppState>,
    quest_id: String,
) -> Result<Quest, String> {
    let (api, raw) = raw_quest(&state, &quest_id).await?;
    let response = api.enroll(&raw).await;
    if !response.ok() {
        return Err(format!("enroll refused · {}", response.summary()));
    }
    let fresh = response.body.get("quest").cloned().unwrap_or(raw);
    let card = quest::to_quest(&fresh);
    let _ = state.db.upsert_quest(&card);
    Ok(card)
}

#[tauri::command]
pub async fn claim_quest(
    app: AppHandle,
    state: State<'_, AppState>,
    quest_id: String,
) -> Result<Quest, String> {
    let (api, raw) = raw_quest(&state, &quest_id).await?;
    let before = quest::to_quest(&raw);
    let response = api.claim(&raw).await;
    if !response.ok() {
        return Err(format!("claim refused · {}", response.summary()));
    }

    let orbs = before.reward_orbs.max(0);
    if orbs > 0 {
        let _ = state.db.record_claim(&quest_id, orbs);
    }

    let fresh = response.body.get("quest").cloned().unwrap_or(raw);
    let mut card = quest::to_quest(&fresh);
    card.state = QuestState::Claimed;
    let _ = state.db.upsert_quest(&card);

    if let Ok(event) = state.db.log_event(
        crate::model::EventLevel::Success,
        "claim",
        &format!("Claimed · {}", card.name),
        Some(&format!("{orbs} orbs credited")),
        Some(&quest_id),
    ) {
        let _ = app.emit("orbforge://activity", event);
    }

    if state.settings.lock().await.desktop_notifications {
        notify(&app, "Reward claimed", &format!("{} · {orbs} orbs", card.name));
    }

    let stats = state.db.stats(STATS_WINDOW_DAYS);
    let _ = app.emit("orbforge://stats", &stats);
    let _ = app.emit("orbforge://quest", &card);

    Ok(card)
}

#[tauri::command]
pub async fn start_runner(
    app: AppHandle,
    state: State<'_, AppState>,
    quest_id: String,
    claim_after: bool,
) -> Result<(), String> {
    {
        let runners = state.runners.lock().await;
        if runners.contains_key(&quest_id) {
            return Err("runner already active".into());
        }
    }

    let (api, raw) = raw_quest(&state, &quest_id).await?;
    let card = quest::to_quest(&raw);
    let settings = state.settings.lock().await.clone();

    let stop = Arc::new(AtomicBool::new(false));
    {
        let mut runners = state.runners.lock().await;
        runners.insert(quest_id.clone(), stop.clone());
    }

    let handle = app.clone();
    let db = state.db.clone();
    let card_for_task = card.clone();
    let notify_enabled = settings.desktop_notifications;
    let quest_name = card.name.clone();

    let emitter: crate::discord::runner::Emitter = Arc::new(move |event| match event {
        RunnerEvent::Progress(progress) => {
            let _ = handle.emit("orbforge://progress", progress);
        }
        RunnerEvent::Log { level, text } => {
            let level_enum = match level {
                "error" => crate::model::EventLevel::Error,
                "warn" => crate::model::EventLevel::Warn,
                "success" => crate::model::EventLevel::Success,
                _ => crate::model::EventLevel::Info,
            };
            if let Ok(event) = db.log_event(level_enum, "runner", &text, None, Some(&card_for_task.id)) {
                let _ = handle.emit("orbforge://activity", event);
            }
            if level == "error" && notify_enabled {
                notify(&handle, "Runner stopped", &text);
            }
        }
        RunnerEvent::Claim(quest_id) => {
            // The runner claims on its own thread, so the ledger and the chart
            // have to be updated here — otherwise orbs only appear on the next
            // board refresh, which can be minutes later.
            if card_for_task.reward_orbs > 0 {
                let _ = db.record_claim(&quest_id, card_for_task.reward_orbs);
            }
            let stats = db.stats(crate::commands::STATS_WINDOW_DAYS);
            let _ = handle.emit("orbforge://stats", &stats);
            if notify_enabled {
                notify(&handle, "Reward claimed", &quest_name);
            }
        }
    });

    let runner = Runner::new(
        api,
        raw,
        card,
        stop,
        emitter,
        claim_after,
        settings.video_interval_sec as f64,
        settings.play_interval_sec as f64,
    );

    // The stop flag has to leave the map when the runner ends, or a finished
    // quest would answer "runner already active" for the rest of the session.
    let cleanup_app = app.clone();
    let cleanup_id = quest_id.clone();
    tauri::async_runtime::spawn(async move {
        let _final_state = runner.run().await;
        if let Some(state) = tauri::Manager::try_state::<AppState>(&cleanup_app) {
            state.runners.lock().await.remove(&cleanup_id);
        }
    });

    Ok(())
}

#[tauri::command]
pub async fn stop_runner(state: State<'_, AppState>, quest_id: String) -> Result<(), String> {
    let mut runners = state.runners.lock().await;
    if let Some(flag) = runners.remove(&quest_id) {
        flag.store(true, Ordering::Relaxed);
    }
    Ok(())
}

#[tauri::command]
pub async fn stop_all_runners(state: State<'_, AppState>) -> Result<(), String> {
    state.stop_runners().await;
    Ok(())
}

#[tauri::command]
pub async fn run_all(
    app: AppHandle,
    state: State<'_, AppState>,
    claim_after: bool,
) -> Result<usize, String> {
    let ids: Vec<String> = {
        let session = state.session.lock().await;
        let live = session.as_ref().ok_or_else(|| "no account linked".to_string())?;
        live.quests
            .iter()
            .filter(|q| {
                matches!(
                    q.state,
                    QuestState::Open | QuestState::Enrolled | QuestState::Stopped | QuestState::Queued
                ) && matches!(q.kind, crate::model::QuestKind::Video | crate::model::QuestKind::Play)
            })
            .map(|q| q.id.clone())
            .collect()
    };

    let mut started = 0usize;
    for id in ids {
        if start_runner(app.clone(), state.clone(), id, claim_after).await.is_ok() {
            started += 1;
        }
    }
    Ok(started)
}

#[tauri::command]
pub async fn stats(state: State<'_, AppState>, days: i64) -> Result<Stats, String> {
    Ok(state.db.stats(days.clamp(1, 90)))
}

#[tauri::command]
pub async fn activity(
    state: State<'_, AppState>,
    limit: usize,
) -> Result<Vec<ActivityEvent>, String> {
    state
        .db
        .recent_events(limit.clamp(1, 500))
        .map_err(|err| err.to_string())
}

#[tauri::command]
pub async fn get_settings(state: State<'_, AppState>) -> Result<Settings, String> {
    let mut current = state.settings.lock().await.clone();
    // The registry is the source of truth: another tool may have removed the
    // entry, and the toggle should show what Windows will actually do.
    current.launch_on_startup = crate::platform::launch_on_startup_enabled();
    Ok(current)
}

#[tauri::command]
pub async fn save_settings(
    state: State<'_, AppState>,
    mut settings: Settings,
) -> Result<Settings, String> {
    if settings.launch_on_startup != crate::platform::launch_on_startup_enabled() {
        crate::platform::set_launch_on_startup(settings.launch_on_startup)?;
    }
    settings.launch_on_startup = crate::platform::launch_on_startup_enabled();

    state
        .db
        .save_settings(&settings)
        .map_err(|err| err.to_string())?;

    state
        .tray_on_close
        .store(settings.minimize_to_tray, Ordering::Relaxed);
    *state.settings.lock().await = settings.clone();
    Ok(settings)
}

#[tauri::command]
pub async fn clear_activity(state: State<'_, AppState>) -> Result<(), String> {
    state.db.clear_events().map_err(|err| err.to_string())
}

#[tauri::command]
pub async fn open_discord() -> Result<(), String> {
    open_url("https://discord.com/channels/@me")
}

#[tauri::command]
pub async fn open_quest(quest_id: String) -> Result<(), String> {
    open_url(&format!("https://discord.com/quests/{quest_id}"))
}

#[tauri::command]
pub async fn open_repo() -> Result<(), String> {
    open_url(REPO_URL)
}

/// Native toast. Failures are swallowed: a notification is never the point of
/// the operation, and a blocked one must not fail a claim that succeeded.
fn notify(app: &AppHandle, title: &str, body: &str) {
    use tauri_plugin_notification::NotificationExt;
    let _ = app.notification().builder().title(title).body(body).show();
}

fn open_url(url: &str) -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        std::process::Command::new("cmd")
            .args(["/C", "start", "", url])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map(|_| ())
            .map_err(|err| format!("could not open browser: {err}"))
    }
    #[cfg(not(windows))]
    {
        std::process::Command::new("xdg-open")
            .arg(url)
            .spawn()
            .map(|_| ())
            .map_err(|err| format!("could not open browser: {err}"))
    }
}
