//! The quest runner.
//!
//! Video quests are credited at 1:1 against wall clock: Discord accepts a
//! `timestamp` but refuses anything more than a couple of seconds past the time
//! elapsed since enrollment. Play quests take a `heartbeat` with the application
//! id; the credit rate tells us whether the server is pacing us, and the cadence
//! adapts when it is.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use rand::Rng;
use serde_json::Value;

use crate::model::{Quest, QuestKind, QuestState, RunnerProgress};

use super::api::Api;
use super::quest;

pub enum RunnerEvent {
    Progress(RunnerProgress),
    Log { level: &'static str, text: String },
    Claim(String),
}

pub type Emitter = Arc<dyn Fn(RunnerEvent) + Send + Sync>;

pub struct Runner {
    api: Arc<Api>,
    raw: Value,
    card: Quest,
    stop: Arc<AtomicBool>,
    emit: Emitter,
    claim_after: bool,
    video_interval: f64,
    play_interval: f64,
    enrolled_at: f64,
    target: f64,
    result: QuestState,
}

const VIDEO_MAX_FUTURE: f64 = 3.0;
const STALL_LIMIT: u32 = 8;
const PLAY_FAST: f64 = 6.0;
const PLAY_RATE_GATE: f64 = 1.35;
const PLAY_CLOCK_GAP: f64 = 15.0;
const PLAY_STALL_SECS: f64 = 75.0;

impl Runner {
    // Eight parameters is the honest shape here: the runner needs the transport,
    // the raw quest payload, the parsed card, its stop flag, the event emitter and
    // three pacing values. Bundling them into a struct would only move the list.
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        api: Arc<Api>,
        raw: Value,
        card: Quest,
        stop: Arc<AtomicBool>,
        emit: Emitter,
        claim_after: bool,
        video_interval: f64,
        play_interval: f64,
    ) -> Self {
        let enrolled_at = quest::epoch(
            raw.pointer("/user_status/enrolled_at"),
        );
        let target = card.target;
        Self {
            api,
            raw,
            card,
            stop,
            emit,
            claim_after,
            video_interval: video_interval.max(1.0),
            play_interval: play_interval.max(5.0),
            enrolled_at: if enrolled_at > 0.0 {
                enrolled_at
            } else {
                chrono::Utc::now().timestamp() as f64
            },
            target,
            result: QuestState::Open,
        }
    }

    fn emit_progress(&self, state: QuestState, value: f64, text: impl Into<String>, eta: Option<f64>) {
        (self.emit)(RunnerEvent::Progress(RunnerProgress {
            quest_id: self.card.id.clone(),
            state,
            progress: value,
            text: text.into(),
            eta_seconds: eta,
        }));
    }

    fn log(&self, level: &'static str, text: impl Into<String>) {
        (self.emit)(RunnerEvent::Log { level, text: text.into() });
    }

    fn stopped(&self) -> bool {
        self.stop.load(Ordering::Relaxed)
    }

    async fn pause(&self, seconds: f64) -> bool {
        let step = Duration::from_millis(120);
        let deadline = Instant::now() + Duration::from_secs_f64(seconds.max(0.0));
        while Instant::now() < deadline {
            if self.stopped() {
                return true;
            }
            tokio::time::sleep(step).await;
        }
        self.stopped()
    }

    fn jittered(&self) -> f64 {
        let mut rng = rand::thread_rng();
        if self.card.kind == QuestKind::Video {
            (self.video_interval + rng.gen_range(-0.5..1.1)).max(3.6)
        } else {
            (self.play_interval + rng.gen_range(-4.0..7.0)).max(12.0)
        }
    }

    /// Fold a server response back into the local quest object.
    fn adopt(&mut self, body: &Value) {
        if let Some(fresh) = body.get("quest").filter(|q| q.get("id").is_some()) {
            self.raw = fresh.clone();
            self.card = quest::to_quest(fresh);
            if self.card.target > 0.0 {
                self.target = self.card.target;
            }
            let enrolled = quest::epoch(fresh.pointer("/user_status/enrolled_at"));
            if enrolled > 0.0 {
                self.enrolled_at = enrolled;
            }
        }
    }

    async fn enroll(&mut self) -> bool {
        if matches!(
            self.card.state,
            QuestState::Enrolled | QuestState::Done | QuestState::Claimed
        ) {
            return true;
        }
        let response = self.api.enroll(&self.raw).await;
        self.log("info", format!("enroll · {}", response.summary()));
        if !response.ok() {
            self.emit_progress(QuestState::Blocked, 0.0, format!("enroll HTTP {}", response.status), None);
            self.result = QuestState::Blocked;
            return false;
        }
        self.adopt(&response.body);
        true
    }

    async fn claim(&mut self) -> QuestState {
        let response = self.api.claim(&self.raw).await;
        // Discord can answer a claim with a captcha challenge instead of the
        // reward. That is not a runner failure — it needs a human, so say so
        // plainly rather than leaving a raw JSON body in the log.
        let needs_human = response.status == 400
            && response
                .body
                .get("captcha_key")
                .map(|value| !value.is_null())
                .unwrap_or(false);

        if needs_human {
            self.log(
                "warn",
                format!("{} · Discord wants a captcha · claim it in the app", self.card.name),
            );
            self.emit_progress(
                QuestState::Done,
                1.0,
                "ready to claim · captcha required in Discord",
                None,
            );
            self.result = QuestState::Done;
            return QuestState::Done;
        }

        self.log("info", format!("claim reward · {}", response.summary()));
        if response.ok() {
            (self.emit)(RunnerEvent::Claim(self.card.id.clone()));
            self.emit_progress(QuestState::Claimed, 1.0, "claimed", None);
            self.result = QuestState::Claimed;
            QuestState::Claimed
        } else {
            self.emit_progress(QuestState::Done, 1.0, format!("claim HTTP {}", response.status), None);
            self.result = QuestState::Done;
            QuestState::Done
        }
    }

    pub async fn run(mut self) -> QuestState {
        self.emit_progress(QuestState::Running, self.card.progress, "starting", None);

        if matches!(self.card.kind, QuestKind::Activity | QuestKind::Stream) {
            let reason = if self.card.kind == QuestKind::Activity {
                "activity quests need the game client running"
            } else {
                "stream quests only count a real desktop stream"
            };
            self.log("warn", format!("{} · {reason}, skipped", self.card.name));
            self.emit_progress(QuestState::Blocked, self.card.progress, "needs the client", None);
            self.result = QuestState::Blocked;
            return QuestState::Blocked;
        }

        if self.card.state == QuestState::Claimed {
            self.emit_progress(QuestState::Claimed, 1.0, "already claimed", None);
            return QuestState::Claimed;
        }

        if !self.enroll().await {
            return QuestState::Blocked;
        }

        if self.card.state == QuestState::Done {
            if self.claim_after {
                return self.claim().await;
            }
            self.emit_progress(QuestState::Done, 1.0, "ready to claim", None);
            return QuestState::Done;
        }

        match self.card.kind {
            QuestKind::Video => self.run_video().await,
            QuestKind::Play => self.run_play().await,
            _ => {
                self.log("warn", format!("{} · no runner for {}", self.card.name, self.card.raw_type));
                self.emit_progress(QuestState::Blocked, self.card.progress, "unsupported", None);
                QuestState::Blocked
            }
        }
    }

    async fn run_video(&mut self) -> QuestState {
        let target = self.target;
        if target <= 0.0 {
            self.emit_progress(QuestState::Blocked, 0.0, "no target in quest config", None);
            return QuestState::Blocked;
        }

        let mut done = self.card.progress;
        let banked = (chrono::Utc::now().timestamp() as f64 - self.enrolled_at).max(0.0);
        self.log(
            "info",
            format!("video · {target:.0}s target · {done:.0}s credited · {banked:.0}s banked"),
        );

        let mut completed = false;
        let chunk = 2.0;

        while !self.stopped() {
            let max_allowed = (chrono::Utc::now().timestamp() as f64 - self.enrolled_at) + VIDEO_MAX_FUTURE;
            let stamp = target.min(max_allowed);

            if stamp - done < chunk {
                let deficit = (done + chunk) - max_allowed;
                let wait = deficit.max(2.5).min(self.jittered()).max(0.35);
                if self.pause(wait).await {
                    break;
                }
                continue;
            }

            let response = self.api.video_progress(&self.card.id, stamp).await;
            if response.rejected_token() {
                self.log("error", "video-progress · token rejected (401)");
                self.emit_progress(QuestState::Blocked, done / target, "token rejected", None);
                return QuestState::Blocked;
            }
            if !response.ok() {
                self.log("warn", format!("video-progress refused · {}", response.summary()));
                if self.pause(3.0).await {
                    break;
                }
                continue;
            }

            done = quest::credited(&response.body, &self.card.raw_type)
                .unwrap_or_else(|| target.min(stamp));
            completed = quest::completed(&response.body);

            self.emit_progress(
                QuestState::Running,
                (done / target).min(1.0),
                format!("video {done:.0}/{:.0}s", target),
                Some((target - done).max(0.0)),
            );
            self.log("info", format!("video-progress {done:.0}/{target:.0}s · HTTP {}", response.status));

            if completed || done >= target - 0.01 {
                break;
            }
            if self.pause(self.jittered()).await {
                break;
            }
        }

        if self.stopped() {
            self.emit_progress(QuestState::Stopped, done / target, format!("stopped · {done:.0}/{target:.0}s"), None);
            return QuestState::Stopped;
        }

        if !completed {
            let stamp = target.min(
                (chrono::Utc::now().timestamp() as f64 - self.enrolled_at) + VIDEO_MAX_FUTURE,
            );
            if stamp > done {
                let response = self.api.video_progress(&self.card.id, stamp).await;
                self.log("info", format!("video-progress final {stamp:.0}s · HTTP {}", response.status));
                completed = quest::completed(&response.body) || response.ok();
                done = quest::credited(&response.body, &self.card.raw_type)
                    .unwrap_or_else(|| target.min(stamp));
            }
        }

        self.emit_progress(
            QuestState::Running,
            (done / target).min(1.0),
            format!("{done:.0}s of {target:.0}s credited"),
            None,
        );

        if self.claim_after && (completed || done >= target - 0.01) {
            return self.claim().await;
        }
        if done < target - 0.01 {
            self.emit_progress(QuestState::Open, done / target, format!("{done:.0}/{target:.0}s · clock bound"), None);
            return QuestState::Open;
        }
        self.emit_progress(QuestState::Done, 1.0, "done", None);
        QuestState::Done
    }

    async fn run_play(&mut self) -> QuestState {
        let target = self.target;
        let Some(app_id) = self.card.app_id.clone() else {
            self.log("warn", "no application id in the quest config");
            self.emit_progress(QuestState::Blocked, 0.0, "no app id", None);
            return QuestState::Blocked;
        };

        let mut done = self.card.progress;
        self.log(
            "info",
            format!(
                "play · app {app_id} · {} target · {done:.0}s credited",
                if target > 0.0 { format!("{:.0} min", target / 60.0) } else { "?".into() }
            ),
        );

        let mut beat_gap = self.play_interval.clamp(2.0, PLAY_FAST);
        let started = Instant::now();
        let opening = done;
        let mut clock_bound = false;
        let mut completed = false;
        let mut stalled: u32 = 0;

        self.log("info", format!("beat cadence {}s · re-checks the credit rate after 8s", beat_gap as i64));

        while !self.stopped() {
            let response = self.api.heartbeat(&self.card.id, Some(&app_id), false).await;

            if response.rejected_token() {
                self.log("error", "heartbeat · token rejected (401)");
                self.emit_progress(QuestState::Blocked, done / target.max(1.0), "token rejected", None);
                return QuestState::Blocked;
            }

            if !response.ok() {
                self.log("warn", format!("heartbeat refused · {}", response.summary()));
                stalled += 1;
                if stalled >= 3 {
                    self.emit_progress(
                        QuestState::Blocked,
                        done / target.max(1.0),
                        format!("heartbeat HTTP {}", response.status),
                        None,
                    );
                    return QuestState::Blocked;
                }
                if self.pause(10.0).await {
                    break;
                }
                continue;
            }

            let credited = quest::credited(&response.body, &self.card.raw_type);
            let next = credited.unwrap_or(done + beat_gap);
            stalled = if next <= done + 0.5 { stalled + 1 } else { 0 };
            done = next;
            completed = completed || quest::completed(&response.body);

            let pct = if target > 0.0 { (done / target).min(1.0) } else { 1.0 };
            self.emit_progress(
                QuestState::Running,
                pct,
                format!("{done:.0}s of {target:.0}s credited"),
                Some((target - done).max(0.0)),
            );
            self.log("info", format!("heartbeat {done:.0}/{target:.0}s · HTTP {}", response.status));

            if completed || (target > 0.0 && done >= target) {
                break;
            }

            let elapsed = started.elapsed().as_secs_f64().max(0.001);
            if !clock_bound && elapsed >= 8.0 {
                let ratio = (done - opening).max(0.0) / elapsed;
                if ratio < PLAY_RATE_GATE {
                    clock_bound = true;
                    beat_gap = beat_gap.max(self.play_interval.min(PLAY_CLOCK_GAP));
                    self.log(
                        "info",
                        format!("credit tracks the clock ({ratio:.2}x) · beats every {}s", beat_gap as i64),
                    );
                } else {
                    self.log(
                        "info",
                        format!("credit {ratio:.2}x the clock · keeping {}s beats", beat_gap as i64),
                    );
                }
            }

            if stalled >= STALL_LIMIT && elapsed >= PLAY_STALL_SECS {
                self.log("warn", "Discord credited no play time · the game itself has to run");
                self.emit_progress(QuestState::Blocked, pct, "no credit from Discord", None);
                return QuestState::Blocked;
            }

            let mut wait = beat_gap + rand::thread_rng().gen_range(0.0..0.8);
            if target > 0.0 {
                wait = wait.min(((target - done) + 0.25).max(0.6));
            }
            if self.pause(wait).await {
                break;
            }
        }

        if self.stopped() {
            self.emit_progress(QuestState::Stopped, done / target.max(1.0), format!("stopped · {done:.0}/{target:.0}s"), None);
            return QuestState::Stopped;
        }

        let response = self.api.heartbeat(&self.card.id, Some(&app_id), true).await;
        self.log("info", format!("heartbeat terminal · HTTP {}", response.status));
        completed = completed || quest::completed(&response.body);
        self.emit_progress(QuestState::Running, 1.0, "play complete", None);

        if self.claim_after && completed {
            return self.claim().await;
        }
        self.emit_progress(QuestState::Done, 1.0, "done", None);
        QuestState::Done
    }
}
