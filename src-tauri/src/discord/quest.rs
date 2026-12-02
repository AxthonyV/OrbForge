//! Mapping from the raw Discord quest object to the UI model.
//!
//! The shape varies by task type and by client version, so every lookup walks a
//! list of candidates rather than assuming one key exists.

use serde_json::Value;

use crate::model::{Quest, QuestKind, QuestState};

const TYPE_ORDER: [&str; 9] = [
    "WATCH_VIDEO",
    "WATCH_VIDEO_ON_MOBILE",
    "PLAY_ON_DESKTOP",
    "PLAY_ON_XBOX",
    "PLAY_ON_PLAYSTATION",
    "STREAM_ON_DESKTOP",
    "PLAY_ACTIVITY",
    "ACHIEVEMENT_IN_ACTIVITY",
    "ACHIEVEMENT",
];

pub fn tasks(quest: &Value) -> Value {
    quest
        .pointer("/config/task_config_v2/tasks")
        .cloned()
        .unwrap_or_else(|| Value::Object(Default::default()))
}

pub fn quest_type(quest: &Value) -> String {
    let map = tasks(quest);
    if let Some(object) = map.as_object() {
        if !object.is_empty() {
            for key in TYPE_ORDER {
                if object.contains_key(key) {
                    return key.to_string();
                }
            }
            if let Some(first) = object.keys().next() {
                return first.clone();
            }
        }
    }
    quest
        .get("type")
        .and_then(Value::as_str)
        .unwrap_or("UNKNOWN")
        .to_string()
}

pub fn kind_of(raw_type: &str) -> QuestKind {
    match raw_type {
        "WATCH_VIDEO" | "WATCH_VIDEO_ON_MOBILE" => QuestKind::Video,
        "PLAY_ON_DESKTOP" | "PLAY_ON_XBOX" | "PLAY_ON_PLAYSTATION" => QuestKind::Play,
        "STREAM_ON_DESKTOP" => QuestKind::Stream,
        "PLAY_ACTIVITY" | "ACHIEVEMENT_IN_ACTIVITY" | "ACHIEVEMENT" => QuestKind::Activity,
        _ => QuestKind::Unknown,
    }
}

pub fn app_id(quest: &Value, raw_type: &str) -> Option<String> {
    if let Some(task) = tasks(quest).get(raw_type) {
        if let Some(first) = task.pointer("/applications/0/id").and_then(Value::as_str) {
            return Some(first.to_string());
        }
        if let Some(id) = task.get("application_id").and_then(Value::as_str) {
            return Some(id.to_string());
        }
    }
    for key in ["content_id", "application_id"] {
        if let Some(id) = quest.pointer(&format!("/config/{key}")).and_then(Value::as_str) {
            if !id.is_empty() {
                return Some(id.to_string());
            }
        }
    }
    quest
        .pointer("/config/application/id")
        .and_then(Value::as_str)
        .map(str::to_string)
}

pub fn target(quest: &Value, raw_type: &str) -> f64 {
    if let Some(task) = tasks(quest).get(raw_type) {
        for key in ["target", "seconds_needed", "duration", "target_value"] {
            if let Some(value) = task.get(key).and_then(Value::as_f64) {
                if value > 0.0 {
                    return value;
                }
            }
        }
        if let Some(minutes) = task.get("minutes_needed").and_then(Value::as_f64) {
            if minutes > 0.0 {
                return minutes * 60.0;
            }
        }
    }
    for key in ["duration", "target"] {
        if let Some(value) = quest.get(key).and_then(Value::as_f64) {
            if value > 0.0 {
                return value;
            }
        }
    }
    0.0
}

pub fn progress(quest: &Value, raw_type: &str) -> f64 {
    if let Some(map) = progress_map(quest) {
        if let Some(entry) = map.get(raw_type) {
            if let Some(value) = entry.get("value").and_then(Value::as_f64) {
                return value;
            }
            if let Some(value) = entry.as_f64() {
                return value;
            }
        }
    }
    if let Some(value) = quest.pointer("/user_status/progress").and_then(Value::as_f64) {
        return value;
    }
    0.0
}

pub fn progress_map(value: &Value) -> Option<serde_json::Map<String, Value>> {
    if let Some(map) = value.get("progress").and_then(Value::as_object) {
        return Some(map.clone());
    }
    if let Some(map) = value
        .pointer("/user_status/progress")
        .and_then(Value::as_object)
    {
        return Some(map.clone());
    }
    None
}

/// Seconds credited for the task type, from a heartbeat or video-progress body.
pub fn credited(value: &Value, raw_type: &str) -> Option<f64> {
    let map = progress_map(value)?;
    let entry = map.get(raw_type)?;
    if let Some(inner) = entry.get("value").and_then(Value::as_f64) {
        return Some(inner);
    }
    entry.as_f64()
}

pub fn completed(value: &Value) -> bool {
    if value.get("completed_at").map(|v| !v.is_null()).unwrap_or(false) {
        return true;
    }
    value
        .pointer("/user_status/completed_at")
        .map(|v| !v.is_null())
        .unwrap_or(false)
}

pub fn epoch(value: Option<&Value>) -> f64 {
    let text = match value.and_then(Value::as_str) {
        Some(text) => text,
        None => return 0.0,
    };
    chrono::DateTime::parse_from_rfc3339(text)
        .map(|dt| dt.timestamp() as f64)
        .unwrap_or(0.0)
}

pub fn expired(quest: &Value) -> bool {
    let raw = quest
        .pointer("/config/expires_at")
        .or_else(|| quest.get("expires_at"));
    let ts = epoch(raw);
    ts > 0.0 && ts < chrono::Utc::now().timestamp() as f64
}

pub fn state(quest: &Value) -> QuestState {
    let status = quest.get("user_status").cloned().unwrap_or(Value::Null);
    if status.get("claimed_at").map(|v| !v.is_null()).unwrap_or(false) {
        return QuestState::Claimed;
    }
    if status.get("completed_at").map(|v| !v.is_null()).unwrap_or(false) {
        return QuestState::Done;
    }
    if expired(quest) {
        return QuestState::Expired;
    }
    if status.get("enrolled_at").map(|v| !v.is_null()).unwrap_or(false) {
        return QuestState::Enrolled;
    }
    QuestState::Open
}

pub fn reward(quest: &Value) -> (String, i64) {
    let config = quest.get("config").cloned().unwrap_or(Value::Null);
    let rewards = config
        .get("rewards_config")
        .or_else(|| config.get("reward_configs"))
        .cloned()
        .unwrap_or(Value::Null);

    let first = if let Some(list) = rewards.get("rewards").and_then(Value::as_array) {
        list.first().cloned()
    } else {
        rewards.as_array().and_then(|list| list.first().cloned())
    };

    let Some(first) = first else {
        return (String::new(), 0);
    };

    let amount = first
        .get("orb_quantity")
        .or_else(|| first.get("amount"))
        .and_then(Value::as_i64)
        .or_else(|| {
            first
                .pointer("/messages/amount")
                .and_then(Value::as_i64)
        })
        .unwrap_or(0);

    let name = first
        .pointer("/messages/name")
        .or_else(|| first.pointer("/messages/name_with_article"))
        .and_then(Value::as_str)
        .unwrap_or("");

    // Discord already ships a human label in `messages.name` ("200 Orbs",
    // "Avatar Decoration"). Composing one on top of it produced "200 200 Orbs",
    // so the server label wins whenever it is present and not a bare number.
    let name_is_label = !name.is_empty() && !name.chars().all(|c| c.is_ascii_digit());
    let label = if name_is_label {
        name.to_string()
    } else if amount > 0 {
        format!("{amount} Orbs")
    } else {
        String::new()
    };

    (label.chars().take(48).collect(), amount)
}

pub fn to_quest(quest: &Value) -> Quest {
    let raw_type = quest_type(quest);
    let kind = kind_of(&raw_type);
    let (reward_label, reward_orbs) = reward(quest);
    let config = quest.get("config").cloned().unwrap_or(Value::Null);

    let name = config
        .pointer("/messages/quest_name")
        .or_else(|| config.pointer("/messages/game_title"))
        .and_then(Value::as_str)
        .or_else(|| quest.get("name").and_then(Value::as_str))
        .unwrap_or("Quest");

    let app = config
        .pointer("/application/name")
        .or_else(|| config.pointer("/messages/game_publisher"))
        .and_then(Value::as_str)
        .unwrap_or("");

    let expires_at = config
        .get("expires_at")
        .or_else(|| quest.get("expires_at"))
        .and_then(Value::as_str)
        .map(str::to_string);

    let enrolled_at = quest
        .pointer("/user_status/enrolled_at")
        .and_then(Value::as_str)
        .map(str::to_string);

    let claimed_at = quest
        .pointer("/user_status/claimed_at")
        .and_then(Value::as_str)
        .map(str::to_string);

    Quest {
        id: quest.get("id").and_then(Value::as_str).unwrap_or_default().to_string(),
        name: name.chars().take(70).collect(),
        app: app.chars().take(40).collect(),
        app_id: app_id(quest, &raw_type),
        raw_type: raw_type.clone(),
        kind,
        reward: if reward_label.is_empty() {
            format!("{reward_orbs} Orbs")
        } else {
            reward_label
        },
        reward_orbs,
        target: target(quest, &raw_type),
        progress: progress(quest, &raw_type),
        state: state(quest),
        expires_at,
        enrolled_at,
        claimed_at,
        note: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn quest_with(task: serde_json::Value) -> Value {
        json!({
            "id": "q1",
            "config": {
                "task_config_v2": { "tasks": task },
                "messages": { "quest_name": "Watch the trailer" },
                "application": { "name": "Some Game" }
            }
        })
    }

    #[test]
    fn detects_each_task_kind() {
        assert_eq!(kind_of("WATCH_VIDEO"), QuestKind::Video);
        assert_eq!(kind_of("WATCH_VIDEO_ON_MOBILE"), QuestKind::Video);
        assert_eq!(kind_of("PLAY_ON_DESKTOP"), QuestKind::Play);
        assert_eq!(kind_of("STREAM_ON_DESKTOP"), QuestKind::Stream);
        assert_eq!(kind_of("PLAY_ACTIVITY"), QuestKind::Activity);
        assert_eq!(kind_of("SOMETHING_NEW"), QuestKind::Unknown);
    }

    #[test]
    fn task_order_beats_object_key_order() {
        // Both keys present: the ordered list decides, not insertion order.
        let quest = quest_with(json!({
            "PLAY_ACTIVITY": {},
            "WATCH_VIDEO": { "seconds_needed": 120 }
        }));
        assert_eq!(quest_type(&quest), "WATCH_VIDEO");
    }

    #[test]
    fn target_reads_seconds_and_minutes() {
        let seconds = quest_with(json!({ "WATCH_VIDEO": { "seconds_needed": 90 } }));
        assert_eq!(target(&seconds, "WATCH_VIDEO"), 90.0);

        let minutes = quest_with(json!({ "PLAY_ON_DESKTOP": { "minutes_needed": 15 } }));
        assert_eq!(target(&minutes, "PLAY_ON_DESKTOP"), 900.0);

        let missing = quest_with(json!({ "WATCH_VIDEO": {} }));
        assert_eq!(target(&missing, "WATCH_VIDEO"), 0.0);
    }

    #[test]
    fn reward_prefers_server_label_over_composed_one() {
        let labelled = json!({
            "config": { "rewards_config": { "rewards": [
                { "orb_quantity": 200, "messages": { "name": "200 Orbs" } }
            ] } }
        });
        let (label, amount) = reward(&labelled);
        assert_eq!(label, "200 Orbs");
        assert_eq!(amount, 200);

        let bare = json!({
            "config": { "rewards_config": { "rewards": [
                { "orb_quantity": 150, "messages": { "name": "150" } }
            ] } }
        });
        assert_eq!(reward(&bare), ("150 Orbs".to_string(), 150));

        let cosmetic = json!({
            "config": { "rewards_config": { "rewards": [
                { "messages": { "name": "Avatar Decoration" } }
            ] } }
        });
        assert_eq!(reward(&cosmetic), ("Avatar Decoration".to_string(), 0));

        assert_eq!(reward(&json!({})), (String::new(), 0));
    }

    #[test]
    fn state_follows_discord_status() {
        let claimed = json!({ "user_status": { "claimed_at": "2026-01-01T00:00:00Z" } });
        assert_eq!(state(&claimed), QuestState::Claimed);

        let done = json!({ "user_status": { "completed_at": "2026-01-01T00:00:00Z" } });
        assert_eq!(state(&done), QuestState::Done);

        let enrolled = json!({ "user_status": { "enrolled_at": "2026-01-01T00:00:00Z" } });
        assert_eq!(state(&enrolled), QuestState::Enrolled);

        let open = json!({ "user_status": {} });
        assert_eq!(state(&open), QuestState::Open);
    }

    #[test]
    fn expired_quests_are_marked() {
        let past = json!({ "config": { "expires_at": "2020-01-01T00:00:00Z" } });
        assert!(expired(&past));
        let future = json!({ "config": { "expires_at": "2099-01-01T00:00:00Z" } });
        assert!(!expired(&future));
        // No date at all is not an expiry.
        assert!(!expired(&json!({ "config": {} })));
    }

    #[test]
    fn progress_reads_both_shapes() {
        let nested = json!({ "user_status": { "progress": { "WATCH_VIDEO": { "value": 42 } } } });
        assert_eq!(progress(&nested, "WATCH_VIDEO"), 42.0);

        let flat = json!({ "progress": { "PLAY_ON_DESKTOP": 12.5 } });
        assert_eq!(progress(&flat, "PLAY_ON_DESKTOP"), 12.5);

        assert_eq!(progress(&json!({}), "WATCH_VIDEO"), 0.0);
    }

    #[test]
    fn mapping_produces_a_complete_card() {
        let quest = quest_with(json!({ "WATCH_VIDEO": { "seconds_needed": 120 } }));
        let card = to_quest(&quest);
        assert_eq!(card.id, "q1");
        assert_eq!(card.name, "Watch the trailer");
        assert_eq!(card.app, "Some Game");
        assert_eq!(card.kind, QuestKind::Video);
        assert_eq!(card.target, 120.0);
        assert_eq!(card.state, QuestState::Open);
    }
}
