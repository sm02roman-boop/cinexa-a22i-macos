mod commands;
mod ddc;
mod macos;
mod mccs;
mod models;
mod storage;

use chrono::{Local, Timelike};
use commands::{
    apply_profile_inner, push_event, refresh_displays_inner, refresh_topology_only, SharedState,
};
use ddc::execute_validated_vcp_write;
use macos::{
    matches_auto_main_rule, restore_colorsync_gamma, set_display_mirroring, set_main_display,
};
use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use storage::Storage;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager, WindowEvent};

fn spawn_background_services(app_handle: tauri::AppHandle, state: Arc<SharedState>) {
    // 1. USB-C Hub & Display Hot-Plug Watcher (fast CoreGraphics-only polling, zero I2C spam)
    let state_watch = state.clone();
    let app_watch = app_handle.clone();
    std::thread::spawn(move || {
        let mut known_ids: HashSet<u32> = state_watch
            .displays
            .lock()
            .map(|d| d.iter().map(|x| x.display_id).collect())
            .unwrap_or_default();

        loop {
            let poll_ms = state_watch
                .preferences
                .lock()
                .map(|p| p.poll_interval_ms.clamp(600, 10_000))
                .unwrap_or(1200);
            std::thread::sleep(Duration::from_millis(poll_ms));

            let current = refresh_topology_only(&state_watch);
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

            let rule = state_watch
                .auto_main_rule
                .lock()
                .map(|r| r.clone())
                .unwrap_or_default();

            if !added.is_empty() {
                for disp in &added {
                    push_event(
                        &state_watch.logs,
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
                                &state_watch.logs,
                                "auto_unmirror",
                                Some(target.name.clone()),
                                true,
                                format!(
                                    "Auto-switched '{}' from Mirrored to Extended Desktop.",
                                    target.name
                                ),
                                None,
                            );
                        }

                        if !target.is_main {
                            match set_main_display(target.display_id, &rule.external_position) {
                                Ok(msg) => {
                                    push_event(
                                        &state_watch.logs,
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
                                        &state_watch.logs,
                                        "auto_main_promoted",
                                        Some(target.name.clone()),
                                        false,
                                        format!("Auto Main Display failed for '{}'.", target.name),
                                        Some(err),
                                    );
                                }
                            }
                        }

                        let _ = refresh_displays_inner(&state_watch);

                        if let Some(ref prof_id) = rule.apply_profile_on_connect {
                            if !prof_id.trim().is_empty() {
                                let _ = apply_profile_inner(prof_id, target.display_id, &state_watch);
                            }
                        }
                    }
                } else {
                    let _ = refresh_displays_inner(&state_watch);
                }

                let _ = app_watch.emit("displays-changed", ());
            } else if removed_count > 0 {
                push_event(
                    &state_watch.logs,
                    "usb_hub_disconnect",
                    None,
                    true,
                    format!(
                        "Detected {} display(s) disconnected (USB-C hub unplugged).",
                        removed_count
                    ),
                    None,
                );
                let _ = refresh_displays_inner(&state_watch);
                let _ = app_watch.emit("displays-changed", ());
            }
        }
    });

    // 2. Day / Night Circadian Auto-Profile Scheduler (runs quietly once per minute)
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(60));
        let mut sched = match state.schedule.lock() {
            Ok(g) => g.clone(),
            Err(_) => continue,
        };
        if !sched.enabled {
            continue;
        }
        let hour = Local::now().hour() as u8;
        let is_day = if sched.day_hour < sched.night_hour {
            hour >= sched.day_hour && hour < sched.night_hour
        } else {
            hour >= sched.day_hour || hour < sched.night_hour
        };
        let slot = if is_day { "day" } else { "night" };
        if sched.last_applied_slot.as_deref() == Some(slot) {
            continue;
        }

        let target_profile = if is_day {
            sched.day_profile_id.clone()
        } else {
            sched.night_profile_id.clone()
        };

        let ext_id = state
            .displays
            .lock()
            .ok()
            .and_then(|d| d.iter().find(|x| !x.is_builtin).map(|x| x.display_id));

        if let Some(display_id) = ext_id {
            if apply_profile_inner(&target_profile, display_id, &state).is_ok() {
                sched.last_applied_slot = Some(slot.to_string());
                let _ = state.storage.save_schedule(&sched);
                if let Ok(mut g) = state.schedule.lock() {
                    *g = sched;
                }
                push_event(
                    &state.logs,
                    "circadian_switch",
                    Some(slot.to_string()),
                    true,
                    format!("Auto-switched to {} profile ('{}').", slot, target_profile),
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
            let schedule = storage.load_schedule();
            let profiles = storage.load_profiles();

            let state = Arc::new(SharedState {
                storage,
                displays: Mutex::new(Vec::new()),
                auto_main_rule: Mutex::new(rule),
                preferences: Mutex::new(prefs),
                schedule: Mutex::new(schedule),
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
            spawn_background_services(app.handle().clone(), state.clone());

            // Rich Native macOS Menu Bar Tray (BetterDisplay-style instant access!)
            let show_item =
                MenuItem::with_id(app, "show", "Open CiNEXA Studio", true, None::<&str>)?;
            let promote_item = MenuItem::with_id(
                app,
                "promote_ext",
                "★ Promote External Display to Main",
                true,
                None::<&str>,
            )?;
            let extend_item = MenuItem::with_id(
                app,
                "unmirror_ext",
                "Switch to Extended Desktop (Un-Mirror)",
                true,
                None::<&str>,
            )?;

            // Quick Brightness Submenu
            let b100 = MenuItem::with_id(app, "bright_100", "100% · Daylight", true, None::<&str>)?;
            let b80 = MenuItem::with_id(app, "bright_80", "80% · Studio", true, None::<&str>)?;
            let b60 = MenuItem::with_id(app, "bright_60", "60% · Reading", true, None::<&str>)?;
            let b35 = MenuItem::with_id(app, "bright_35", "35% · Darkroom", true, None::<&str>)?;
            let bright_menu = Submenu::with_items(
                app,
                "Quick Brightness (Hardware)",
                true,
                &[&b100, &b80, &b60, &b35],
            )?;

            // Quick Profiles Submenu
            let p_desk =
                MenuItem::with_id(app, "prof_preset-studio-desk", "Studio Desk · 100Hz", true, None::<&str>)?;
            let p_code = MenuItem::with_id(
                app,
                "prof_preset-deep-coding",
                "Deep Coding · Eye-Care",
                true,
                None::<&str>,
            )?;
            let p_game = MenuItem::with_id(
                app,
                "prof_preset-competitive-gaming",
                "Competitive Gaming · 100Hz",
                true,
                None::<&str>,
            )?;
            let p_media =
                MenuItem::with_id(app, "prof_preset-cinema-media", "Cinema & Media", true, None::<&str>)?;
            let p_read =
                MenuItem::with_id(app, "prof_preset-reading-docs", "Reading & Docs", true, None::<&str>)?;
            let p_night = MenuItem::with_id(
                app,
                "prof_preset-midnight-darkroom",
                "Midnight Darkroom",
                true,
                None::<&str>,
            )?;
            let profiles_menu = Submenu::with_items(
                app,
                "Quick Profiles",
                true,
                &[&p_desk, &p_code, &p_game, &p_media, &p_read, &p_night],
            )?;

            let reset_lut = MenuItem::with_id(
                app,
                "reset_lut",
                "Restore Native ColorSync LUT",
                true,
                None::<&str>,
            )?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let quit_item =
                MenuItem::with_id(app, "quit", "Quit CiNEXA Studio", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[
                    &show_item,
                    &sep1,
                    &promote_item,
                    &extend_item,
                    &bright_menu,
                    &profiles_menu,
                    &reset_lut,
                    &sep2,
                    &quit_item,
                ],
            )?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("CiNEXA Studio — Walton CiNEXA A22i");
            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let state_for_menu = state.clone();
            let _tray = tray_builder
                .on_menu_event(move |app_handle, event| {
                    let id = event.id.as_ref();
                    match id {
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
                            let displays = refresh_topology_only(&state_for_menu);
                            if let Some(ext) = displays.iter().find(|d| !d.is_builtin) {
                                let _ = set_main_display(ext.display_id, &rule.external_position);
                                let _ = refresh_topology_only(&state_for_menu);
                                let _ = app_handle.emit("displays-changed", ());
                            }
                        }
                        "unmirror_ext" => {
                            let displays = refresh_topology_only(&state_for_menu);
                            if let Some(ext) = displays.iter().find(|d| !d.is_builtin) {
                                let _ = set_display_mirroring(ext.display_id, None);
                                let _ = refresh_topology_only(&state_for_menu);
                                let _ = app_handle.emit("displays-changed", ());
                            }
                        }
                        "reset_lut" => {
                            restore_colorsync_gamma();
                            if let Ok(mut g) = state_for_menu.soft_brightness.lock() {
                                g.clear();
                            }
                            if let Ok(mut g) = state_for_menu.soft_warmth.lock() {
                                g.clear();
                            }
                            if let Ok(mut g) = state_for_menu.soft_gamma.lock() {
                                g.clear();
                            }
                            if let Ok(mut g) = state_for_menu.soft_black_level.lock() {
                                g.clear();
                            }
                            let _ = app_handle.emit("displays-changed", ());
                        }
                        "quit" => app_handle.exit(0),
                        _ if id.starts_with("bright_") => {
                            if let Ok(val) = id.trim_start_matches("bright_").parse::<u32>() {
                                if let Ok(mut guard) = state_for_menu.displays.lock() {
                                    if let Some(ext) = guard.iter_mut().find(|d| !d.is_builtin) {
                                        let _ = execute_validated_vcp_write(ext, 0x10, val);
                                    }
                                }
                                let _ = app_handle.emit("displays-changed", ());
                            }
                        }
                        _ if id.starts_with("prof_") => {
                            let prof_id = id.trim_start_matches("prof_");
                            let ext_id = state_for_menu
                                .displays
                                .lock()
                                .ok()
                                .and_then(|d| d.iter().find(|x| !x.is_builtin).map(|x| x.display_id));
                            if let Some(did) = ext_id {
                                let _ = apply_profile_inner(prof_id, did, &state_for_menu);
                                let _ = app_handle.emit("displays-changed", ());
                            }
                        }
                        _ => {}
                    }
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
            commands::get_schedule,
            commands::update_schedule,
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
