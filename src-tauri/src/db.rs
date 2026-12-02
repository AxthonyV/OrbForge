//! SQLite persistence: quests, sessions, orbs, activity and settings.
//!
//! `rusqlite::Connection` is `Send` but not `Sync`, so the handle lives behind a
//! plain mutex. Every method is short and synchronous — the guard never crosses
//! an await point, which keeps the Tauri command futures `Send`.

use std::path::{Path, PathBuf};
use std::sync::Mutex;

use chrono::{Duration, Local, TimeZone, Utc};
use rusqlite::{params, Connection as Sqlite, OptionalExtension};

use crate::model::{
    ActivityEvent, EventLevel, Quest, QuestKind, QuestState, Settings, StatPoint, Stats,
};

pub struct Db {
    conn: Mutex<Sqlite>,
    path: PathBuf,
}

impl Db {
    pub fn open(path: &Path) -> rusqlite::Result<Self> {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let conn = Sqlite::open(path)?;
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "synchronous", "NORMAL")?;
        let db = Self { conn: Mutex::new(conn), path: path.to_path_buf() };
        db.migrate()?;
        Ok(db)
    }

    pub fn path(&self) -> String {
        self.path.to_string_lossy().to_string()
    }

    fn with<T>(&self, f: impl FnOnce(&Sqlite) -> rusqlite::Result<T>) -> rusqlite::Result<T> {
        let guard = self.conn.lock().unwrap_or_else(|poison| poison.into_inner());
        f(&guard)
    }

    fn migrate(&self) -> rusqlite::Result<()> {
        self.with(|conn| {
            conn.execute_batch(
                r#"
                CREATE TABLE IF NOT EXISTS quests (
                    id           TEXT PRIMARY KEY,
                    name         TEXT NOT NULL,
                    app          TEXT NOT NULL DEFAULT '',
                    app_id       TEXT,
                    raw_type     TEXT NOT NULL DEFAULT 'UNKNOWN',
                    kind         TEXT NOT NULL DEFAULT 'unknown',
                    reward       TEXT NOT NULL DEFAULT '',
                    reward_orbs  INTEGER NOT NULL DEFAULT 0,
                    target       REAL NOT NULL DEFAULT 0,
                    progress     REAL NOT NULL DEFAULT 0,
                    state        TEXT NOT NULL DEFAULT 'open',
                    expires_at   TEXT,
                    enrolled_at  TEXT,
                    note         TEXT,
                    updated_at   INTEGER NOT NULL DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS events (
                    id       INTEGER PRIMARY KEY AUTOINCREMENT,
                    ts       REAL NOT NULL,
                    level    TEXT NOT NULL,
                    kind     TEXT NOT NULL,
                    title    TEXT NOT NULL,
                    detail   TEXT,
                    quest_id TEXT
                );
                CREATE INDEX IF NOT EXISTS idx_events_ts ON events(ts DESC);

                CREATE TABLE IF NOT EXISTS sessions (
                    id         INTEGER PRIMARY KEY AUTOINCREMENT,
                    started_at REAL NOT NULL,
                    ended_at   REAL,
                    seconds    INTEGER NOT NULL DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS orbs (
                    id       INTEGER PRIMARY KEY AUTOINCREMENT,
                    quest_id TEXT NOT NULL,
                    amount   INTEGER NOT NULL,
                    ts       REAL NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_orbs_ts ON orbs(ts DESC);

                -- One row per quest. The unique index is what makes a claim
                -- idempotent, so a re-claim or a board refresh cannot double
                -- count the same reward. Existing duplicates are collapsed
                -- first, otherwise the index would refuse to build.
                DELETE FROM orbs WHERE id NOT IN (SELECT MIN(id) FROM orbs GROUP BY quest_id);
                CREATE UNIQUE INDEX IF NOT EXISTS idx_orbs_quest ON orbs(quest_id);

                CREATE TABLE IF NOT EXISTS settings (
                    key   TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );
                "#,
            )
        })
    }

    // ---- quests -----------------------------------------------------------

    pub fn upsert_quest(&self, q: &Quest) -> rusqlite::Result<()> {
        self.with(|conn| {
            conn.execute(
                r#"INSERT INTO quests (id,name,app,app_id,raw_type,kind,reward,reward_orbs,target,progress,state,expires_at,enrolled_at,note,updated_at)
                   VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15)
                   ON CONFLICT(id) DO UPDATE SET
                     name=excluded.name, app=excluded.app, app_id=excluded.app_id,
                     raw_type=excluded.raw_type, kind=excluded.kind, reward=excluded.reward,
                     reward_orbs=excluded.reward_orbs, target=excluded.target,
                     progress=excluded.progress, state=excluded.state,
                     expires_at=excluded.expires_at, enrolled_at=excluded.enrolled_at,
                     note=excluded.note, updated_at=excluded.updated_at"#,
                params![
                    q.id,
                    q.name,
                    q.app,
                    q.app_id,
                    q.raw_type,
                    kind_key(q.kind),
                    q.reward,
                    q.reward_orbs,
                    q.target,
                    q.progress,
                    state_key(q.state),
                    q.expires_at,
                    q.enrolled_at,
                    q.note,
                    Utc::now().timestamp(),
                ],
            )
        })?;
        Ok(())
    }

    /// Seed the orb ledger from the quests table alone, with no network.
    ///
    /// The board is cached between launches, so a user who claimed rewards
    /// before this build existed — or in the Discord client — has rows marked
    /// `claimed` and an empty ledger, which reads as "22 quests done, 0 orbs".
    ///
    /// Dating them by `updated_at` would stack every historical claim onto the
    /// day the cache was last written, which draws a fake spike. `enrolled_at`
    /// is the real instant the quest was taken on, so it is the closest honest
    /// stamp available until Discord reports `claimed_at` on the next refresh.
    ///
    /// Returns how many rewards were added.
    pub fn backfill_orbs_from_quests(&self) -> usize {
        self.with(|conn| {
            // Repair rows seeded from `updated_at`. The match on
            // `orbs.ts = quests.updated_at` only hits those seeded rows — a real
            // claim is written with the clock, so it can never be touched.
            conn.execute(
                r#"UPDATE orbs SET ts = CAST(strftime('%s', quests.enrolled_at) AS REAL)
                   FROM quests
                   WHERE orbs.quest_id = quests.id
                     AND orbs.ts = quests.updated_at
                     AND quests.enrolled_at IS NOT NULL
                     AND strftime('%s', quests.enrolled_at) IS NOT NULL"#,
                [],
            )
            .ok();

            conn.execute(
                r#"INSERT OR IGNORE INTO orbs (quest_id, amount, ts)
                   SELECT id, reward_orbs,
                          COALESCE(CAST(strftime('%s', enrolled_at) AS REAL), updated_at)
                   FROM quests
                   WHERE state = 'claimed' AND reward_orbs > 0"#,
                [],
            )
        })
        .unwrap_or(0)
    }

    pub fn load_quests(&self) -> rusqlite::Result<Vec<Quest>> {
        self.with(|conn| {
            let mut stmt = conn.prepare(
                r#"SELECT id,name,app,app_id,raw_type,kind,reward,reward_orbs,target,progress,state,expires_at,enrolled_at,note
                   FROM quests ORDER BY updated_at DESC LIMIT 200"#,
            )?;
            let rows = stmt.query_map([], |row| {
                Ok(Quest {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    app: row.get(2)?,
                    app_id: row.get(3)?,
                    raw_type: row.get(4)?,
                    kind: kind_from(&row.get::<_, String>(5)?),
                    reward: row.get(6)?,
                    reward_orbs: row.get(7)?,
                    target: row.get(8)?,
                    progress: row.get(9)?,
                    state: state_from(&row.get::<_, String>(10)?),
                    expires_at: row.get(11)?,
                    enrolled_at: row.get(12)?,
                    claimed_at: None,
                    note: row.get(13)?,
                })
            })?;
            rows.collect()
        })
    }

    pub fn record_claim(&self, quest_id: &str, orbs: i64) -> rusqlite::Result<()> {
        self.with(|conn| {
            conn.execute(
                "INSERT OR IGNORE INTO orbs (quest_id, amount, ts) VALUES (?1, ?2, ?3)",
                params![quest_id, orbs, Utc::now().timestamp() as f64],
            )
        })?;
        Ok(())
    }

    /// Backfills rewards claimed outside OrbForge — in the Discord client, on
    /// another machine, or before the app was installed. Discord reports
    /// `claimed_at` on the quest itself, so the board is the source of truth and
    /// the orbs table is only a ledger of what has already been counted.
    ///
    /// Returns how many rewards were added.
    pub fn reconcile_claims(&self, quests: &[Quest]) -> usize {
        let now = Utc::now().timestamp() as f64;
        self.with(|conn| {
            let mut stmt =
                conn.prepare("INSERT OR IGNORE INTO orbs (quest_id, amount, ts) VALUES (?1, ?2, ?3)")?;
            let mut added = 0usize;
            for quest in quests {
                if quest.state != QuestState::Claimed || quest.reward_orbs <= 0 {
                    continue;
                }
                // Claim time, not refresh time: a quest claimed last month must
                // not land in today's column of the chart.
                let ts = quest
                    .claimed_at
                    .as_deref()
                    .and_then(|text| chrono::DateTime::parse_from_rfc3339(text).ok())
                    .map(|dt| dt.timestamp() as f64)
                    .filter(|ts| *ts > 0.0)
                    .unwrap_or(now);
                if stmt.execute(params![quest.id, quest.reward_orbs, ts])? > 0 {
                    added += 1;
                }
            }
            Ok(added)
        })
        .unwrap_or(0)
    }

    // ---- events -----------------------------------------------------------

    pub fn log_event(
        &self,
        level: EventLevel,
        kind: &str,
        title: &str,
        detail: Option<&str>,
        quest_id: Option<&str>,
    ) -> rusqlite::Result<ActivityEvent> {
        let ts = Utc::now().timestamp() as f64;
        let id = self.with(|conn| {
            conn.execute(
                "INSERT INTO events (ts, level, kind, title, detail, quest_id) VALUES (?1,?2,?3,?4,?5,?6)",
                params![ts, level_key(level), kind, title, detail, quest_id],
            )?;
            Ok(conn.last_insert_rowid())
        })?;
        Ok(ActivityEvent {
            id,
            ts,
            level,
            kind: kind.to_string(),
            title: title.to_string(),
            detail: detail.map(str::to_string),
            quest_id: quest_id.map(str::to_string),
        })
    }

    pub fn recent_events(&self, limit: usize) -> rusqlite::Result<Vec<ActivityEvent>> {
        self.with(|conn| {
            let mut stmt = conn.prepare(
                "SELECT id, ts, level, kind, title, detail, quest_id FROM events ORDER BY ts DESC, id DESC LIMIT ?1",
            )?;
            let rows = stmt.query_map([limit as i64], |row| {
                Ok(ActivityEvent {
                    id: row.get(0)?,
                    ts: row.get(1)?,
                    level: level_from(&row.get::<_, String>(2)?),
                    kind: row.get(3)?,
                    title: row.get(4)?,
                    detail: row.get(5)?,
                    quest_id: row.get(6)?,
                })
            })?;
            rows.collect()
        })
    }

    pub fn clear_events(&self) -> rusqlite::Result<()> {
        self.with(|conn| conn.execute("DELETE FROM events", []))?;
        Ok(())
    }

    // ---- sessions ---------------------------------------------------------

    pub fn session_seconds(&self) -> i64 {
        self.with(|conn| {
            conn.query_row("SELECT COALESCE(SUM(seconds),0) FROM sessions", [], |row| row.get(0))
        })
        .unwrap_or(0)
    }

    pub fn record_session(&self, started_at: f64, seconds: i64) {
        let _ = self.with(|conn| {
            conn.execute(
                "INSERT INTO sessions (started_at, ended_at, seconds) VALUES (?1, ?2, ?3)",
                params![started_at, Utc::now().timestamp() as f64, seconds],
            )
        });
    }

    // ---- stats ------------------------------------------------------------

    pub fn stats(&self, days: i64) -> Stats {
        let orbs_total = self
            .with(|conn| {
                conn.query_row("SELECT COALESCE(SUM(amount),0) FROM orbs", [], |row| row.get(0))
            })
            .unwrap_or(0);
        let quests_completed = self
            .with(|conn| conn.query_row("SELECT COUNT(*) FROM quests WHERE state='claimed'", [], |row| row.get(0)))
            .unwrap_or(0);
        let session_seconds = self.session_seconds();

        let mut history = Vec::with_capacity(days.max(1) as usize);
        let today = Local::now().date_naive();
        for offset in (0..days.max(1)).rev() {
            let day = today - Duration::days(offset);
            // Midnight local, not midnight UTC: a claim at 21:00 belongs to that
            // day's column for the user, which is what the chart is read as.
            let start = day
                .and_hms_opt(0, 0, 0)
                .and_then(|naive| Local.from_local_datetime(&naive).single())
                .map(|dt| dt.timestamp())
                .unwrap_or(0) as f64;
            let end = (day + Duration::days(1))
                .and_hms_opt(0, 0, 0)
                .and_then(|naive| Local.from_local_datetime(&naive).single())
                .map(|dt| dt.timestamp())
                .unwrap_or((start as i64) + 86_400) as f64;
            let orbs: i64 = self
                .with(|conn| {
                    conn.query_row(
                        "SELECT COALESCE(SUM(amount),0) FROM orbs WHERE ts >= ?1 AND ts < ?2",
                        params![start, end],
                        |row| row.get(0),
                    )
                })
                .unwrap_or(0);
            let quests: i64 = self
                .with(|conn| {
                    conn.query_row(
                        "SELECT COUNT(*) FROM orbs WHERE ts >= ?1 AND ts < ?2",
                        params![start, end],
                        |row| row.get(0),
                    )
                })
                .unwrap_or(0);
            history.push(StatPoint { day: day.format("%Y-%m-%d").to_string(), orbs, quests });
        }

        Stats { orbs_total, quests_completed, session_seconds, history }
    }

    // ---- settings ---------------------------------------------------------

    pub fn load_settings(&self) -> Settings {
        let raw: Option<String> = self
            .with(|conn| {
                conn.query_row("SELECT value FROM settings WHERE key='app'", [], |row| row.get(0))
                    .optional()
            })
            .unwrap_or(None);
        raw.and_then(|json| serde_json::from_str::<Settings>(&json).ok())
            .unwrap_or_default()
    }

    pub fn save_settings(&self, settings: &Settings) -> rusqlite::Result<()> {
        let json = serde_json::to_string(settings).unwrap_or_else(|_| "{}".into());
        self.with(|conn| {
            conn.execute(
                "INSERT INTO settings (key, value) VALUES ('app', ?1)
                 ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                params![json],
            )
        })?;
        Ok(())
    }
}

fn kind_key(kind: QuestKind) -> &'static str {
    match kind {
        QuestKind::Video => "video",
        QuestKind::Play => "play",
        QuestKind::Stream => "stream",
        QuestKind::Activity => "activity",
        QuestKind::Unknown => "unknown",
    }
}

fn kind_from(value: &str) -> QuestKind {
    match value {
        "video" => QuestKind::Video,
        "play" => QuestKind::Play,
        "stream" => QuestKind::Stream,
        "activity" => QuestKind::Activity,
        _ => QuestKind::Unknown,
    }
}

fn state_key(state: QuestState) -> &'static str {
    match state {
        QuestState::Open => "open",
        QuestState::Enrolled => "enrolled",
        QuestState::Running => "running",
        QuestState::Done => "done",
        QuestState::Claimed => "claimed",
        QuestState::Blocked => "blocked",
        QuestState::Expired => "expired",
        QuestState::Queued => "queued",
        QuestState::Stopped => "stopped",
    }
}

fn state_from(value: &str) -> QuestState {
    match value {
        "enrolled" => QuestState::Enrolled,
        "running" => QuestState::Running,
        "done" => QuestState::Done,
        "claimed" => QuestState::Claimed,
        "blocked" => QuestState::Blocked,
        "expired" => QuestState::Expired,
        "queued" => QuestState::Queued,
        "stopped" => QuestState::Stopped,
        _ => QuestState::Open,
    }
}

fn level_key(level: EventLevel) -> &'static str {
    match level {
        EventLevel::Info => "info",
        EventLevel::Warn => "warn",
        EventLevel::Error => "error",
        EventLevel::Success => "success",
    }
}

fn level_from(value: &str) -> EventLevel {
    match value {
        "warn" => EventLevel::Warn,
        "error" => EventLevel::Error,
        "success" => EventLevel::Success,
        _ => EventLevel::Info,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{QuestKind, QuestState};

    fn temp_db(tag: &str) -> Db {
        let path = std::env::temp_dir()
            .join(format!("orbforge-test-{tag}-{}.db", uuid::Uuid::new_v4()));
        Db::open(&path).expect("open temp db")
    }

    fn quest(id: &str, state: QuestState, orbs: i64, enrolled_at: Option<&str>) -> Quest {
        Quest {
            id: id.to_string(),
            name: format!("Quest {id}"),
            app: "App".into(),
            app_id: None,
            raw_type: "WATCH_VIDEO".into(),
            kind: QuestKind::Video,
            reward: format!("{orbs} Orbs"),
            reward_orbs: orbs,
            target: 120.0,
            progress: 0.0,
            state,
            expires_at: None,
            enrolled_at: enrolled_at.map(str::to_string),
            claimed_at: None,
            note: None,
        }
    }

    #[test]
    fn recording_the_same_claim_twice_counts_once() {
        let db = temp_db("claim");
        db.record_claim("q1", 200).unwrap();
        db.record_claim("q1", 200).unwrap();
        db.record_claim("q1", 200).unwrap();

        let stats = db.stats(30);
        assert_eq!(stats.orbs_total, 200);
        assert_eq!(stats.quests_completed, 0);
    }

    #[test]
    fn distinct_claims_accumulate() {
        let db = temp_db("accumulate");
        db.record_claim("q1", 100).unwrap();
        db.record_claim("q2", 250).unwrap();
        assert_eq!(db.stats(30).orbs_total, 350);
    }

    #[test]
    fn completed_count_tracks_claimed_quests() {
        let db = temp_db("completed");
        db.upsert_quest(&quest("q1", QuestState::Claimed, 100, None)).unwrap();
        db.upsert_quest(&quest("q2", QuestState::Done, 100, None)).unwrap();
        db.upsert_quest(&quest("q3", QuestState::Open, 100, None)).unwrap();
        assert_eq!(db.stats(30).quests_completed, 1);
    }

    #[test]
    fn backfill_seeds_the_ledger_from_the_board() {
        let db = temp_db("backfill");
        db.upsert_quest(&quest("q1", QuestState::Claimed, 120, Some("2026-01-02T03:04:05Z")))
            .unwrap();
        db.upsert_quest(&quest("q2", QuestState::Done, 999, Some("2026-01-02T03:04:05Z")))
            .unwrap();

        assert_eq!(db.backfill_orbs_from_quests(), 1);
        assert_eq!(db.stats(30).orbs_total, 120);

        // Idempotent: a second pass adds nothing.
        assert_eq!(db.backfill_orbs_from_quests(), 0);
        assert_eq!(db.stats(30).orbs_total, 120);
    }

    #[test]
    fn reconcile_picks_up_claims_made_outside_the_app() {
        let db = temp_db("reconcile");
        let mut q = quest("q1", QuestState::Claimed, 300, Some("2026-01-02T03:04:05Z"));
        q.claimed_at = Some("2026-01-02T03:04:05Z".into());

        assert_eq!(db.reconcile_claims(&[q]), 1);
        assert_eq!(db.stats(30).orbs_total, 300);
        // Second pass is a no-op, which is what keeps the ledger honest.
        let mut again = quest("q1", QuestState::Claimed, 300, Some("2026-01-02T03:04:05Z"));
        again.claimed_at = Some("2026-01-02T03:04:05Z".into());
        assert_eq!(db.reconcile_claims(&[again]), 0);
        assert_eq!(db.stats(30).orbs_total, 300);
    }

    #[test]
    fn history_is_one_bucket_per_day() {
        let db = temp_db("history");
        let stats = db.stats(30);
        assert_eq!(stats.history.len(), 30);
        // Oldest first, today last.
        assert!(stats.history.windows(2).all(|w| w[0].day < w[1].day));
    }

    #[test]
    fn settings_round_trip() {
        let db = temp_db("settings");
        let mut settings = Settings::default();
        settings.auto_start = true;
        settings.video_interval_sec = 12;
        db.save_settings(&settings).unwrap();

        let loaded = db.load_settings();
        assert!(loaded.auto_start);
        assert_eq!(loaded.video_interval_sec, 12);
    }

    #[test]
    fn events_are_read_back_newest_first() {
        let db = temp_db("events");
        db.log_event(EventLevel::Info, "test", "first", None, None).unwrap();
        db.log_event(EventLevel::Warn, "test", "second", Some("detail"), None).unwrap();

        let events = db.recent_events(10).unwrap();
        assert_eq!(events.len(), 2);
        assert_eq!(events[0].title, "second");
        assert_eq!(events[0].level, EventLevel::Warn);
    }
}
