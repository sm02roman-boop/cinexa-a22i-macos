mod commands;
mod ddc;
mod macos;
mod mccs;
mod models;
mod storage;

use commands::{
    apply_profile_inner, push_event, refresh_displays_inner, refresh_topology_only, SharedState,
};
use macos::{matches_auto_main_rule, set_display_mirroring, set_main_display};
use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use storage::Storage;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager, WindowEvent};

fn spawn_usb_hub_watcher(app_handle: tauri::AppHandle, state: Arc<SharedState>) {
    std::thread::spawn(move || {
        let mut known_ids: HashSet<u32> = state
            .displays
            .lock()
            .map(|d| d.iter().map(|x| x.display_id).collect())
            .unwrap_or_default();

        loop {
            let poll_ms = state
                .preferences
                .lock()
                .map(|p| p.poll_interval_ms.clamp(600, 10_000))
                .unwrap_or(1200);
            std::thread::sleep(Duration::from_millis(poll_ms));

            // Fast CoreGraphics-only topology check (zero I²C polling overhead!)
            let current = refresh_topology_only(&state);
            let current_ids: HashSet<u32> = current.iter().map(|d| d.display_id).collect();

            if current_ids == known_ids {
                continue;
            }

            let added: Vec<_> = current
                .iter()
                .filter(|d| !known_ids.contains(&d.display_id))
                .cloned()
                .collect();

            let removed_count = known_ids.difference(&current_ids).count();
            known_ids = current_ids;

            let rule = state
                .auto_main_rule
                .lock()
                .map(|r| r.clone())
                .unwrap_or_default();

            if !added.is_empty() {
                for disp in &added {
                    push_event(
                        &state.logs,
                        "usb_hub_connect",
                        Some(disp.name.clone()),
                        true,
                        format!(
                            "Detected newly attached display '{}' ({}×{} @ {:.0}Hz).",
                            disp.name,
                            disp.logical_width,
                            disp.logical_height,
                            disp.refresh_rate_hz
                        ),
                        disp.connection_type.clone(),
                    );
                }

                if rule.enabled {
                    if let Some(target) = added.iter().find(|d| matches_auto_main_rule(d, &rule)) {
                        let delay = rule.settle_delay_ms.clamp(250, 8000);
                        std::thread::sleep(Duration::from_millis(delay));

                        if rule.auto_unmirror_on_connect && target.is_mirroring {
                            let _ = set_display_mirroring(target.display_id, None);
                            push_event(
                                &state.logs,
                                "auto_unmirror",
                                Some(target.name.clone()),
                                true,
                                format!("Auto-switched '{}' from Mirrored to Extended Desktop.", target.name),
                                None,
                            );
                        }

                        if !target.is_main {
                            match set_main_display(target.display_id, &rule.external_position) {
                                Ok(msg) => {
                                    push_event(
                                        &state.logs,
                                        "auto_main_promoted",
                                        Some(target.name.clone()),
                                        true,
                                        format!(
                                            "Auto-promoted '{}' to Main Display after USB-C hub connect.",
                                            target.name
                                        ),
                                        Some(msg),
                                    );
                                }
                                Err(err) => {
                                    push_event(
                                        &state.logs,
                                        "auto_main_promoted",
                                        Some(target.name.clone()),
                                        false,
                                        format!("Auto Main Display failed for '{}'.", target.name),
                                        Some(err),
                                    );
                                }
                            }
                        }

                        if let Some(ref prof_id) = rule.apply_profile_on_connect {
                            if !prof_id.trim().is_empty() {
                                let _ = apply_profile_inner(prof_id, target.display_id, &state);
                            }
                        }

                        let _ = refresh_displays_inner(&state);
                    }
                }

                let _ = app_handle.emit("displays-changed", ());
            } else if removed_count > 0 {
                push_event(
                    &state.logs,
                    "usb_hub_disconnect",
                    None,
                    true,
                    format!(
                        "Detected {} display(s) disconnected (USB-C hub unplugged).",
                        removed_count
                    ),
                    None,
                );
                let _ = app_handle.emit("displays-changed", ());
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let config_dir = app
                .path()
                .app_config_dir()
                .unwrap_or_else(|_| std::env::temp_dir().join("cinexa-studio"));
            let storage = Storage::new(config_dir);
            let rule = storage.load_auto_main_rule();
            let prefs = storage.load_preferences();
            let profiles = storage.load_profiles();

            let state = Arc::new(SharedState {
                storage,
                displays: Mutex::new(Vec::new()),
                auto_main_rule: Mutex::new(rule),
                preferences: Mutex::new(prefs),
                profiles: Mutex::new(profiles),
                logs: Mutex::new(Vec::new()),
                soft_brightness: Mutex::new(HashMap::new()),
                soft_warmth: Mutex::new(HashMap::new()),
                soft_gamma: Mutex::new(HashMap::new()),
                soft_black_level: Mutex::new(HashMap::new()),
                cached_ddc: Mutex::new(None),
            });

            let initial = refresh_displays_inner(&state);
            push_event(
                &state.logs,
                "startup",
                None,
                true,
                format!(
                    "CiNEXA Studio initialized ({} active macOS display(s) detected).",
                    initial.len()
                ),
                None,
            );

            app.manage(state.clone());
            spawn_usb_hub_watcher(app.handle().clone(), state.clone());

            let show_item =
                MenuItem::with_id(app, "show", "Open CiNEXA Studio", true, None::<&str>)?;
            let promote_item = MenuItem::with_id(
                app,
                "promote_ext",
                "Promote External Display to Main",
                true,
                None::<&str>,
            )?;
            let quit_item =
                MenuItem::with_id(app, "quit", "Quit CiNEXA Studio", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &promote_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("CiNEXA Studio — Walton CiNEXA A22i");
            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let state_for_menu = state.clone();
            let _tray = tray_builder
                .on_menu_event(move |app_handle, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(window) = app_handle.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    "promote_ext" => {
                        let rule = state_for_menu
                            .auto_main_rule
                            .lock()
                            .map(|r| r.clone())
                            .unwrap_or_default();
                        let displays = refresh_displays_inner(&state_for_menu);
                        if let Some(ext) = displays.iter().find(|d| !d.is_builtin) {
                            let _ = set_main_display(ext.display_id, &rule.external_position);
                            let _ = refresh_displays_inner(&state_for_menu);
                            let _ = app_handle.emit("displays-changed", ());
                        }
                    }
                    "quit" => {
                        app_handle.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        if let Some(window) = tray.app_handle().get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                })
                .build(app);

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let state = window.state::<Arc<SharedState>>();
                let keep_in_bar = state
                    .preferences
                    .lock()
                    .map(|p| p.keep_in_menu_bar)
                    .unwrap_or(true);
                if keep_in_bar {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_displays,
            commands::promote_main_display,
            commands::set_mirroring,
            commands::set_display_resolution,
            commands::set_display_brightness_warmth,
            commands::read_vcp_feature,
            commands::write_vcp_feature,
            commands::test_ddc_bus,
            commands::reset_all_color_tables,
            commands::get_auto_main_rule,
            commands::update_auto_main_rule,
            commands::list_profiles,
            commands::save_profile,
            commands::restore_default_profiles,
            commands::delete_profile,
            commands::apply_profile,
            commands::get_preferences,
            commands::update_preferences,
            commands::reset_preferences,
            commands::get_event_logs,
            commands::clear_event_logs,
            commands::get_app_metadata,
            commands::export_diagnostics,
        ])
        .run(tauri::generate_context!())
        .expect("error while running CiNEXA Studio");
}
