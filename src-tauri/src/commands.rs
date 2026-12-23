use crate::macos::{
    apply_gamma_brightness_and_warmth, enumerate_displays, restore_colorsync_gamma,
    set_display_mode, set_main_display,
};
use crate::models::{
    AppMetadata, AppPreferences, AutoMainRule, DiagnosticSnapshot, DisplayProfile,
    ExternalPosition, HubEventLog, MacDisplay,
};
use crate::storage::{sync_macos_launch_agent, Storage};
use chrono::Utc;
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use tauri::State;
use uuid::Uuid;

pub struct SharedState {
    pub storage: Storage,
    pub displays: Mutex<Vec<MacDisplay>>,
    pub auto_main_rule: Mutex<AutoMainRule>,
    pub preferences: Mutex<AppPreferences>,
    pub profiles: Mutex<Vec<DisplayProfile>>,
    pub logs: Mutex<Vec<HubEventLog>>,
    pub soft_brightness: Mutex<HashMap<u32, u8>>,
    pub soft_warmth: Mutex<HashMap<u32, u8>>,
}

pub fn push_event(
    logs: &Mutex<Vec<HubEventLog>>,
    kind: &str,
    display_name: Option<String>,
    success: bool,
    summary: impl Into<String>,
    detail: Option<String>,
) {
    if let Ok(mut guard) = logs.lock() {
        guard.insert(
            0,
            HubEventLog {
                id: Uuid::new_v4().to_string(),
                timestamp: Utc::now().to_rfc3339(),
                kind: kind.to_string(),
                display_name,
                success,
                summary: summary.into(),
                detail,
            },
        );
        if guard.len() > 250 {
            guard.truncate(250);
        }
    }
}

pub fn build_metadata() -> AppMetadata {
    AppMetadata {
        name: "CiNEXA Studio".to_string(),
        subtitle: "macOS Display Control & USB Hub Auto-Main Utility".to_string(),
        target_monitor: "Walton CiNEXA A22i (WD215I09)".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        release_channel: option_env!("CINEXA_RELEASE_CHANNEL")
            .unwrap_or("stable")
            .to_string(),
        target_triple: option_env!("CINEXA_TARGET_TRIPLE")
            .unwrap_or(std::env::consts::OS)
            .to_string(),
        build_profile: option_env!("CINEXA_BUILD_PROFILE")
            .unwrap_or("debug")
            .to_string(),
        runtime_platform: format!("{}-{}", std::env::consts::OS, std::env::consts::ARCH),
        core_graphics_active: cfg!(target_os = "macos"),
        ddc_engine: if cfg!(target_os = "macos") {
            "CoreGraphics DisplayConfig + Gamma LUT Engine".to_string()
        } else {
            "Non-macOS Host".to_string()
        },
    }
}

pub fn refresh_displays_inner(state: &SharedState) -> Vec<MacDisplay> {
    let b = state
        .soft_brightness
        .lock()
        .map(|g| g.clone())
        .unwrap_or_default();
    let w = state
        .soft_warmth
        .lock()
        .map(|g| g.clone())
        .unwrap_or_default();
    let detected = enumerate_displays(&b, &w);
    if let Ok(mut guard) = state.displays.lock() {
        *guard = detected.clone();
    }
    detected
}

#[tauri::command]
pub fn list_displays(state: State<'_, Arc<SharedState>>) -> Result<Vec<MacDisplay>, String> {
    Ok(refresh_displays_inner(&state))
}

#[tauri::command]
pub fn promote_main_display(
    display_id: u32,
    position: Option<ExternalPosition>,
    state: State<'_, Arc<SharedState>>,
) -> Result<Vec<MacDisplay>, String> {
    let rule_pos = position.unwrap_or_else(|| {
        state
            .auto_main_rule
            .lock()
            .map(|r| r.external_position.clone())
            .unwrap_or(ExternalPosition::Above)
    });

    let display_name = state
        .displays
        .lock()
        .ok()
        .and_then(|d| d.iter().find(|x| x.display_id == display_id).map(|x| x.name.clone()));

    match set_main_display(display_id, &rule_pos) {
        Ok(msg) => {
            push_event(
                &state.logs,
                "main_display",
                display_name,
                true,
                msg,
                Some(format!("Alignment: {:?}", rule_pos)),
            );
            Ok(refresh_displays_inner(&state))
        }
        Err(err) => {
            push_event(
                &state.logs,
                "main_display",
                display_name,
                false,
                "Failed to promote display to Main",
                Some(err.clone()),
            );
            Err(err)
        }
    }
}

#[tauri::command]
pub fn set_display_resolution(
    display_id: u32,
    width: usize,
    height: usize,
    refresh_hz: f64,
    prefer_hidpi: bool,
    state: State<'_, Arc<SharedState>>,
) -> Result<Vec<MacDisplay>, String> {
    let display_name = state
        .displays
        .lock()
        .ok()
        .and_then(|d| d.iter().find(|x| x.display_id == display_id).map(|x| x.name.clone()));

    match set_display_mode(display_id, width, height, refresh_hz, prefer_hidpi) {
        Ok(msg) => {
            push_event(&state.logs, "display_mode", display_name, true, msg, None);
            Ok(refresh_displays_inner(&state))
        }
        Err(err) => {
            push_event(
                &state.logs,
                "display_mode",
                display_name,
                false,
                "Mode switch failed",
                Some(err.clone()),
            );
            Err(err)
        }
    }
}

#[tauri::command]
pub fn set_display_brightness_warmth(
    display_id: u32,
    brightness_percent: u8,
    warmth_percent: u8,
    state: State<'_, Arc<SharedState>>,
) -> Result<Vec<MacDisplay>, String> {
    let b = brightness_percent.clamp(15, 100);
    let w = warmth_percent.clamp(0, 100);
    apply_gamma_brightness_and_warmth(display_id, b, w)?;

    if let Ok(mut guard) = state.soft_brightness.lock() {
        guard.insert(display_id, b);
    }
    if let Ok(mut guard) = state.soft_warmth.lock() {
        guard.insert(display_id, w);
    }

    Ok(refresh_displays_inner(&state))
}

#[tauri::command]
pub fn reset_all_color_tables(state: State<'_, Arc<SharedState>>) -> Result<Vec<MacDisplay>, String> {
    restore_colorsync_gamma();
    if let Ok(mut guard) = state.soft_brightness.lock() {
        guard.clear();
    }
    if let Ok(mut guard) = state.soft_warmth.lock() {
        guard.clear();
    }
    push_event(
        &state.logs,
        "gamma_reset",
        None,
        true,
        "Restored native macOS ColorSync LUT tables across all displays.",
        None,
    );
    Ok(refresh_displays_inner(&state))
}

#[tauri::command]
pub fn get_auto_main_rule(state: State<'_, Arc<SharedState>>) -> Result<AutoMainRule, String> {
    state
        .auto_main_rule
        .lock()
        .map(|g| g.clone())
        .map_err(|_| "Lock poisoned".to_string())
}

#[tauri::command]
pub fn update_auto_main_rule(
    rule: AutoMainRule,
    state: State<'_, Arc<SharedState>>,
) -> Result<AutoMainRule, String> {
    state.storage.save_auto_main_rule(&rule)?;
    if let Ok(mut guard) = state.auto_main_rule.lock() {
        *guard = rule.clone();
    }
    push_event(
        &state.logs,
        "auto_main_rule",
        None,
        true,
        if rule.enabled {
            "Updated USB Hub Auto Main Display rule (Enabled)."
        } else {
            "Updated USB Hub Auto Main Display rule (Paused)."
        },
        Some(format!(
            "Mode: {:?}, Settle delay: {} ms, Position: {:?}",
            rule.match_mode, rule.settle_delay_ms, rule.external_position
        )),
    );
    Ok(rule)
}

#[tauri::command]
pub fn list_profiles(state: State<'_, Arc<SharedState>>) -> Result<Vec<DisplayProfile>, String> {
    state
        .profiles
        .lock()
        .map(|g| g.clone())
        .map_err(|_| "Lock poisoned".to_string())
}

#[tauri::command]
pub fn save_profile(
    mut profile: DisplayProfile,
    state: State<'_, Arc<SharedState>>,
) -> Result<DisplayProfile, String> {
    if profile.id.trim().is_empty() {
        profile.id = Uuid::new_v4().to_string();
    }
    profile.updated_at = Utc::now().to_rfc3339();
    let mut guard = state
        .profiles
        .lock()
        .map_err(|_| "Lock poisoned".to_string())?;
    if let Some(existing) = guard.iter_mut().find(|p| p.id == profile.id) {
        *existing = profile.clone();
    } else {
        guard.push(profile.clone());
    }
    state.storage.save_profiles(&guard)?;
    Ok(profile)
}

#[tauri::command]
pub fn delete_profile(profile_id: String, state: State<'_, Arc<SharedState>>) -> Result<(), String> {
    let mut guard = state
        .profiles
        .lock()
        .map_err(|_| "Lock poisoned".to_string())?;
    guard.retain(|p| p.id != profile_id);
    state.storage.save_profiles(&guard)?;
    Ok(())
}

#[tauri::command]
pub fn apply_profile(
    profile_id: String,
    display_id: u32,
    state: State<'_, Arc<SharedState>>,
) -> Result<Vec<MacDisplay>, String> {
    let profile = {
        let guard = state
            .profiles
            .lock()
            .map_err(|_| "Lock poisoned".to_string())?;
        guard
            .iter()
            .find(|p| p.id == profile_id)
            .cloned()
            .ok_or_else(|| "Profile not found.".to_string())?
    };

    if profile.set_as_main {
        let pos = state
            .auto_main_rule
            .lock()
            .map(|r| r.external_position.clone())
            .unwrap_or(ExternalPosition::Above);
        let _ = set_main_display(display_id, &pos);
    }

    if let (Some(w), Some(h)) = (profile.target_width, profile.target_height) {
        let hz = profile.target_refresh_hz.unwrap_or(100.0);
        let _ = set_display_mode(display_id, w, h, hz, profile.prefer_hidpi);
    }

    let _ = apply_gamma_brightness_and_warmth(
        display_id,
        profile.brightness_percent,
        profile.warmth_percent,
    );
    if let Ok(mut guard) = state.soft_brightness.lock() {
        guard.insert(display_id, profile.brightness_percent);
    }
    if let Ok(mut guard) = state.soft_warmth.lock() {
        guard.insert(display_id, profile.warmth_percent);
    }

    push_event(
        &state.logs,
        "profile_apply",
        Some(profile.name.clone()),
        true,
        format!("Applied profile '{}' to display {}.", profile.name, display_id),
        None,
    );

    Ok(refresh_displays_inner(&state))
}

#[tauri::command]
pub fn get_preferences(state: State<'_, Arc<SharedState>>) -> Result<AppPreferences, String> {
    state
        .preferences
        .lock()
        .map(|g| g.clone())
        .map_err(|_| "Lock poisoned".to_string())
}

#[tauri::command]
pub fn update_preferences(
    preferences: AppPreferences,
    state: State<'_, Arc<SharedState>>,
) -> Result<AppPreferences, String> {
    sync_macos_launch_agent(preferences.launch_at_login)?;
    state.storage.save_preferences(&preferences)?;
    if let Ok(mut guard) = state.preferences.lock() {
        *guard = preferences.clone();
    }
    Ok(preferences)
}

#[tauri::command]
pub fn reset_preferences(state: State<'_, Arc<SharedState>>) -> Result<AppPreferences, String> {
    let defaults = AppPreferences::default();
    let _ = sync_macos_launch_agent(defaults.launch_at_login);
    state.storage.save_preferences(&defaults)?;
    if let Ok(mut guard) = state.preferences.lock() {
        *guard = defaults.clone();
    }
    Ok(defaults)
}

#[tauri::command]
pub fn get_event_logs(state: State<'_, Arc<SharedState>>) -> Result<Vec<HubEventLog>, String> {
    state
        .logs
        .lock()
        .map(|g| g.clone())
        .map_err(|_| "Lock poisoned".to_string())
}

#[tauri::command]
pub fn clear_event_logs(state: State<'_, Arc<SharedState>>) -> Result<(), String> {
    if let Ok(mut guard) = state.logs.lock() {
        guard.clear();
    }
    Ok(())
}

#[tauri::command]
pub fn get_app_metadata() -> Result<AppMetadata, String> {
    Ok(build_metadata())
}

#[tauri::command]
pub fn export_diagnostics(state: State<'_, Arc<SharedState>>) -> Result<DiagnosticSnapshot, String> {
    let displays = refresh_displays_inner(&state);
    let rule = state
        .auto_main_rule
        .lock()
        .map(|g| g.clone())
        .unwrap_or_default();
    let prefs = state
        .preferences
        .lock()
        .map(|g| g.clone())
        .unwrap_or_default();
    let logs = state.logs.lock().map(|g| g.clone()).unwrap_or_default();

    Ok(DiagnosticSnapshot {
        generated_at: Utc::now().to_rfc3339(),
        metadata: build_metadata(),
        auto_main_rule: rule,
        preferences: prefs,
        displays,
        event_logs: logs,
    })
}
