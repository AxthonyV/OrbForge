mod commands;
mod db;
mod discord;
mod model;
mod platform;
mod state;

use std::path::PathBuf;
use std::sync::atomic::Ordering;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::Manager;

use crate::db::Db;
use crate::state::AppState;

fn database_path() -> PathBuf {
    // Keep the store next to the user's local app data, not next to the exe.
    let base = std::env::var("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| std::env::temp_dir());
    base.join("OrbForge").join("orbforge.db")
}

fn show_main(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let path = database_path();
    let db = Db::open(&path).expect("failed to open the OrbForge database");

    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .manage(AppState::new(db))
        .setup(|app| {
            let handle = app.handle().clone();

            // Tray: close-to-tray needs a way back, otherwise hiding is a trap.
            let show_item = MenuItem::with_id(app, "show", "Show OrbForge", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let mut tray = TrayIconBuilder::with_id("main-tray")
                .tooltip("OrbForge")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_main(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_title("OrbForge");

                // Closing hides to the tray only while the user asked for it; the
                // flag is an AtomicBool so this synchronous handler can read it.
                let app_handle = handle.clone();
                window.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        let hide = app_handle
                            .state::<AppState>()
                            .tray_on_close
                            .load(Ordering::Relaxed);
                        if hide {
                            api.prevent_close();
                            if let Some(window) = app_handle.get_webview_window("main") {
                                let _ = window.hide();
                            }
                        }
                    }
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::boot,
            commands::scan_tokens,
            commands::connect_account,
            commands::disconnect_account,
            commands::fetch_quests,
            commands::enroll_quest,
            commands::claim_quest,
            commands::start_runner,
            commands::stop_runner,
            commands::stop_all_runners,
            commands::run_all,
            commands::stats,
            commands::activity,
            commands::get_settings,
            commands::save_settings,
            commands::clear_activity,
            commands::open_discord,
            commands::open_quest,
            commands::open_repo,
        ])
        .build(tauri::generate_context!())
        .expect("error while building OrbForge")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                flush_session(app);
            }
        });
}

/// Persist the linked session's length once, on the way out. The DB only sees a
/// row when a session is swapped or unlinked, so quitting without this would
/// drop every minute since the account was linked.
fn flush_session(app: &tauri::AppHandle) {
    let state = app.state::<AppState>();
    let started = state.session_start.swap(0, Ordering::Relaxed);
    if started <= 0 {
        return;
    }
    let seconds = chrono::Utc::now().timestamp() - started;
    if seconds > 0 {
        state.db.record_session(started as f64, seconds);
    }
}
