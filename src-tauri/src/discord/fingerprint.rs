//! Client fingerprint and request headers.
//!
//! Discord fingerprints REST traffic through `X-Super-Properties`. A stable
//! identity per token means the account does not look like a new device on
//! every launch, which is exactly what an automation check would flag.

use base64::engine::general_purpose::STANDARD as B64;
use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::json;
use uuid::Uuid;

pub const CLIENT_VERSION: &str = "1.0.9236";
pub const BUILD_NUMBER: u64 = 539_951;
pub const NATIVE_BUILD_NUMBER: u64 = 81_687;
pub const ELECTRON_VERSION: &str = "37.6.0";
pub const CHROME_VERSION: &str = "138.0.7204.251";
pub const OS_VERSION: &str = "10.0.19045";
pub const RELEASE_CHANNEL: &str = "stable";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Fingerprint {
    pub launch_id: String,
    pub session_id: String,
    pub signature: String,
    pub locale: String,
    pub timezone: String,
    pub chrome: String,
    pub os_version: String,
}

impl Default for Fingerprint {
    fn default() -> Self {
        Self {
            launch_id: Uuid::new_v4().to_string(),
            session_id: Uuid::new_v4().to_string(),
            signature: Uuid::new_v4().to_string(),
            locale: "en-US".into(),
            timezone: "Europe/London".into(),
            chrome: CHROME_VERSION.into(),
            os_version: OS_VERSION.into(),
        }
    }
}

impl Fingerprint {
    pub fn user_agent(&self) -> String {
        format!(
            "Mozilla/5.0 (Windows NT {}; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) discord/{} Chrome/{} Electron/{} Safari/537.36",
            self.os_version, CLIENT_VERSION, self.chrome, ELECTRON_VERSION
        )
    }

    pub fn properties(&self) -> serde_json::Value {
        json!({
            "os": "Windows",
            "browser": "Discord Client",
            "release_channel": RELEASE_CHANNEL,
            "client_version": CLIENT_VERSION,
            "os_version": self.os_version,
            "os_arch": "x64",
            "app_arch": "x64",
            "system_locale": self.locale,
            "has_client_mods": false,
            "client_launch_id": self.launch_id,
            "browser_user_agent": self.user_agent(),
            "browser_version": self.chrome,
            "os_sdk_version": self.os_version.rsplit('.').next().unwrap_or("19045"),
            "client_build_number": BUILD_NUMBER,
            "native_build_number": NATIVE_BUILD_NUMBER,
            "client_event_source": null,
            "launch_signature": self.signature,
            "client_heartbeat_session_id": self.session_id,
            "client_app_state": "focused",
        })
    }

    pub fn super_properties(&self) -> String {
        let raw = serde_json::to_string(&self.properties()).unwrap_or_else(|_| "{}".into());
        B64.encode(raw)
    }
}

pub fn headers(token: &str, fp: &Fingerprint) -> Vec<(&'static str, String)> {
    let major = fp.chrome.split('.').next().unwrap_or("138");
    vec![
        ("Authorization", token.to_string()),
        ("Content-Type", "application/json".to_string()),
        ("User-Agent", fp.user_agent()),
        ("Accept", "*/*".to_string()),
        ("Accept-Language", format!("{},en;q=0.9", fp.locale)),
        ("Origin", "https://discord.com".to_string()),
        ("Referer", "https://discord.com/channels/@me".to_string()),
        ("X-Super-Properties", fp.super_properties()),
        ("X-Discord-Locale", fp.locale.clone()),
        ("X-Discord-Timezone", fp.timezone.clone()),
        ("X-Debug-Options", "bugReporterEnabled".to_string()),
        ("Pragma", "no-cache".to_string()),
        ("Priority", "u=1, i".to_string()),
        (
            "Sec-CH-UA",
            format!("\"Not)A;Brand\";v=\"8\", \"Chromium\";v=\"{major}\""),
        ),
        ("Sec-CH-UA-Mobile", "?0".to_string()),
        ("Sec-CH-UA-Platform", "\"Windows\"".to_string()),
        ("Sec-Fetch-Dest", "empty".to_string()),
        ("Sec-Fetch-Mode", "cors".to_string()),
        ("Sec-Fetch-Site", "same-origin".to_string()),
    ]
}
