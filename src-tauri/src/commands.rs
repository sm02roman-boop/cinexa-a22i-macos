use crate::ddc::{
    execute_validated_vcp_write, probe_external_vcp_features, read_vcp, transport_name,
};
use crate::macos::{
    apply_optical_lut, enumerate_displays, restore_colorsync_gamma,
    set_display_mirroring, set_display_mode, set_main_display,
};
use crate::mccs::format_hex;
use crate::models::{
    AccessStatus, AppMetadata, AppPreferences, AutoMainRule, BrightnessControlMode,
    CircadianSchedule, DdcProbeResult, DiagnosticSnapshot, DisplayProfile, ExternalPosition,
    HubEventLog, MacDisplay, ProfileApplyReport, ProfileApplyStep, VcpFeature, VcpWriteResponse,
};
use crate::storage::{default_wd215i09_profiles, sync_macos_launch_agent, Storage};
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
    pub schedule: Mutex<CircadianSchedule>,
    pub profiles: Mutex<Vec<DisplayProfile>>,
    pub logs: Mutex<Vec<HubEventLog>>,
    pub soft_brightness: Mutex<HashMap<u32, u8>>,
    pub soft_warmth: Mutex<HashMap<u32, u8>>,
    pub soft_gamma: Mutex<HashMap<u32, f32>>,
    pub soft_black_level: Mutex<HashMap<u32, i8>>,
    pub cached_ddc: Mutex<Option<(bool, Vec<VcpFeature>)>>,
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
        if guard.len() > 300 {
            guard.truncate(300);
        }
    }
}

pub fn build_metadata() -> AppMetadata {
    AppMetadata {
        name: "CiNEXA Studio".to_string(),
        subtitle: "macOS Display Control & USB-C Hub Auto-Main Utility".to_string(),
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
        ddc_engine: transport_name().to_string(),
    }
}

fn hydrate_ddc_into_displays(
    detected: &mut [MacDisplay],
    cached: Option<(bool, Vec<VcpFeature>)>,
) {
    for disp in detected.iter_mut() {
        disp.ddc_transport = transport_name().to_string();
        if !disp.is_builtin {
            if let Some((alive, ref features)) = cached {
                disp.ddc_supported = alive;
                if alive {
                    disp.brightness_mode = BrightnessControlMode::HardwareDdc;
                    if let Some(hw_b) = features
                        .iter()
                        .find(|f| f.code == 0x10)
                        .and_then(|f| f.current_value)
                    {
                        disp.brightness_percent = hw_b.min(100) as u8;
                    }
                    disp.contrast_percent = features
                        .iter()
                        .find(|f| f.code == 0x12)
                        .and_then(|f| f.current_value)
                        .map(|v| v.min(100) as u8);
                    disp.volume_percent = features
                        .iter()
                        .find(|f| f.code == 0x62)
                        .and_then(|f| f.current_value)
                        .map(|v| v.min(100) as u8);
                    disp.muted = features
                        .iter()
                        .find(|f| f.code == 0x8D)
                        .and_then(|f| f.current_value)
                        .map(|v| v == 1);
                }
                disp.vcp_features = features.clone();
            }
        }
    }
}

/// Fast CoreGraphics-only topology refresh (zero I²C bus traffic — safe for 1.2s background watcher).
pub fn refresh_topology_only(state: &SharedState) -> Vec<MacDisplay> {
    let b = state.soft_brightness.lock().map(|g| g.clone()).unwrap_or_default();
    let w = state.soft_warmth.lock().map(|g| g.clone()).unwrap_or_default();
    let gm = state.soft_gamma.lock().map(|g| g.clone()).unwrap_or_default();
    let bl = state.soft_black_level.lock().map(|g| g.clone()).unwrap_or_default();
    let mut detected = enumerate_displays(&b, &w, &gm, &bl);
    let cached = state.cached_ddc.lock().ok().and_then(|g| g.clone());
    hydrate_ddc_into_displays(&mut detected, cached);

    if let Ok(mut guard) = state.displays.lock() {
        *guard = detected.clone();
    }
    detected
}

/// Full hardware refresh: CoreGraphics topology + fresh Apple Silicon IOAVService I²C VCP probe.
pub fn refresh_displays_inner(state: &SharedState) -> Vec<MacDisplay> {
    let b = state.soft_brightness.lock().map(|g| g.clone()).unwrap_or_default();
    let w = state.soft_warmth.lock().map(|g| g.clone()).unwrap_or_default();
    let gm = state.soft_gamma.lock().map(|g| g.clone()).unwrap_or_default();
    let bl = state.soft_black_level.lock().map(|g| g.clone()).unwrap_or_default();
    let mut detected = enumerate_displays(&b, &w, &gm, &bl);

    let has_external = detected.iter().any(|d| !d.is_builtin);
    let probed = if has_external {
        let res = probe_external_vcp_features();
        if let Ok(mut c) = state.cached_ddc.lock() {
            *c = Some(res.clone());
        }
        Some(res)
    } else {
        if let Ok(mut c) = state.cached_ddc.lock() {
            *c = None;
        }
        None
    };

    hydrate_ddc_into_displays(&mut detected, probed);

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
pub fn set_mirroring(
    display_id: u32,
    master_display_id: Option<u32>,
    state: State<'_, Arc<SharedState>>,
) -> Result<Vec<MacDisplay>, String> {
    match set_display_mirroring(display_id, master_display_id) {
        Ok(msg) => {
            push_event(&state.logs, "mirror_display", None, true, msg, None);
            Ok(refresh_displays_inner(&state))
        }
        Err(err) => {
            push_event(
                &state.logs,
                "mirror_display",
                None,
                false,
                "Display mirroring change failed",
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
    gamma_lut: Option<f32>,
    black_level_lut: Option<i8>,
    state: State<'_, Arc<SharedState>>,
) -> Result<Vec<MacDisplay>, String> {
    let b = brightness_percent.clamp(15, 100);
    let w = warmth_percent.clamp(0, 100);
    let g = gamma_lut
        .unwrap_or_else(|| {
            state
                .soft_gamma
                .lock()
                .ok()
                .and_then(|m| m.get(&display_id).copied())
                .unwrap_or(1.0)
        })
        .clamp(0.60, 2.20);
    let bl = black_level_lut
        .unwrap_or_else(|| {
            state
                .soft_black_level
                .lock()
                .ok()
                .and_then(|m| m.get(&display_id).copied())
                .unwrap_or(0)
        })
        .clamp(-25, 25);

    let prefer_ddc = state
        .preferences
        .lock()
        .map(|p| p.prefer_hardware_ddc)
        .unwrap_or(true);

    let mut used_hw_ddc = false;
    if prefer_ddc {
        if let Ok(mut guard) = state.displays.lock() {
            if let Some(disp) = guard.iter_mut().find(|d| d.display_id == display_id) {
                if !disp.is_builtin && disp.ddc_supported {
                    let resp = execute_validated_vcp_write(disp, 0x10, b as u32);
                    used_hw_ddc = resp.confirmed;
                }
            }
        }
    }

    let lut_brightness = if used_hw_ddc { 100 } else { b };
    apply_optical_lut(display_id, lut_brightness, w, g, bl)?;

    if let Ok(mut guard) = state.soft_brightness.lock() {
        guard.insert(display_id, b);
    }
    if let Ok(mut guard) = state.soft_warmth.lock() {
        guard.insert(display_id, w);
    }
    if let Ok(mut guard) = state.soft_gamma.lock() {
        guard.insert(display_id, g);
    }
    if let Ok(mut guard) = state.soft_black_level.lock() {
        guard.insert(display_id, bl);
    }

    if used_hw_ddc {
        if let Ok(mut c) = state.cached_ddc.lock() {
            if let Some((_, ref mut feats)) = *c {
                if let Some(f) = feats.iter_mut().find(|x| x.code == 0x10) {
                    f.current_value = Some(b as u32);
                }
            }
        }
    }

    Ok(refresh_topology_only(&state))
}

#[tauri::command]
pub fn read_vcp_feature(
    display_id: u32,
    code: u8,
    state: State<'_, Arc<SharedState>>,
) -> Result<VcpFeature, String> {
    let hex = format_hex(code);
    match read_vcp(code) {
        Ok(reply) => {
            push_event(
                &state.logs,
                "vcp_read",
                Some(hex.clone()),
                true,
                format!("VCP {} read confirmed: {} / {}", hex, reply.current, reply.max),
                Some(reply.raw_hex.clone()),
            );
            let mut guard = state.displays.lock().map_err(|_| "Lock poisoned".to_string())?;
            let disp = guard
                .iter_mut()
                .find(|d| d.display_id == display_id)
                .ok_or_else(|| "Display not found.".to_string())?;
            let feat = disp
                .vcp_features
                .iter_mut()
                .find(|f| f.code == code)
                .ok_or_else(|| "VCP feature not found.".to_string())?;
            feat.current_value = Some(reply.current);
            if reply.max > 0 {
                feat.max_value = Some(reply.max);
            }
            feat.read_status = AccessStatus::Supported;
            feat.last_hardware_response = Some(reply.raw_hex);
            feat.last_error = None;
            Ok(feat.clone())
        }
        Err(err) => {
            push_event(
                &state.logs,
                "vcp_read",
                Some(hex.clone()),
                false,
                format!("VCP {} hardware read failed", hex),
                Some(err.clone()),
            );
            Err(err)
        }
    }
}

#[tauri::command]
pub fn write_vcp_feature(
    display_id: u32,
    code: u8,
    value: u32,
    state: State<'_, Arc<SharedState>>,
) -> Result<VcpWriteResponse, String> {
    let mut guard = state.displays.lock().map_err(|_| "Lock poisoned".to_string())?;
    let disp = guard
        .iter_mut()
        .find(|d| d.display_id == display_id)
        .ok_or_else(|| "Display not found.".to_string())?;

    let resp = execute_validated_vcp_write(disp, code, value);
    if resp.confirmed {
        if let Ok(mut c) = state.cached_ddc.lock() {
            if let Some((_, ref mut feats)) = *c {
                if let Some(f) = feats.iter_mut().find(|x| x.code == code) {
                    f.current_value = Some(resp.confirmed_value.unwrap_or(value));
                }
            }
        }
    }
    push_event(
        &state.logs,
        "vcp_write",
        Some(disp.name.clone()),
        resp.confirmed,
        format!("VCP {} → {}: {}", resp.hex_code, value, resp.message),
        resp.error.clone(),
    );
    Ok(resp)
}

#[tauri::command]
pub fn test_ddc_bus(
    display_id: u32,
    state: State<'_, Arc<SharedState>>,
) -> Result<DdcProbeResult, String> {
    let started = std::time::Instant::now();
    let (alive, features) = probe_external_vcp_features();
    let elapsed = started.elapsed().as_millis() as u64;

    let readable = features
        .iter()
        .filter(|f| f.read_status == AccessStatus::Supported)
        .count();
    let writable = features
        .iter()
        .filter(|f| f.write_status == AccessStatus::Supported)
        .count();

    let summary = if alive {
        format!(
            "Apple Silicon IOAVService I²C DDC/CI verified in {} ms ({} readable, {} writable VCP registers).",
            elapsed, readable, writable
        )
    } else {
        "Hardware I²C DDC/CI did not reply (USB-C hub or HDMI adapter may filter I²C). CoreGraphics DisplayConfig, Auto-Main, and 256-LUT Optics remain active.".to_string()
    };

    push_event(
        &state.logs,
        "ddc_probe",
        Some(format!("Display {}", display_id)),
        alive,
        summary.clone(),
        Some(format!("Latency: {} ms", elapsed)),
    );

    let _ = refresh_displays_inner(&state);

    Ok(DdcProbeResult {
        display_id,
        ddc_responsive: alive,
        core_graphics_ok: cfg!(target_os = "macos"),
        transport: transport_name().to_string(),
        latency_ms: elapsed,
        readable_features: readable,
        writable_features: writable,
        summary,
        error: if alive {
            None
        } else {
            Some("No I²C ACK on 0x37/0x51".to_string())
        },
        tested_at: Utc::now().to_rfc3339(),
    })
}

#[tauri::command]
pub fn reset_all_color_tables(
    state: State<'_, Arc<SharedState>>,
) -> Result<Vec<MacDisplay>, String> {
    restore_colorsync_gamma();
    if let Ok(mut guard) = state.soft_brightness.lock() {
        guard.clear();
    }
    if let Ok(mut guard) = state.soft_warmth.lock() {
        guard.clear();
    }
    if let Ok(mut guard) = state.soft_gamma.lock() {
        guard.clear();
    }
    if let Ok(mut guard) = state.soft_black_level.lock() {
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
            "Updated USB-C Hub Auto Main Display rule (Enabled)."
        } else {
            "Updated USB-C Hub Auto Main Display rule (Paused)."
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
pub fn restore_default_profiles(
    state: State<'_, Arc<SharedState>>,
) -> Result<Vec<DisplayProfile>, String> {
    let defaults = default_wd215i09_profiles();
    let mut guard = state
        .profiles
        .lock()
        .map_err(|_| "Lock poisoned".to_string())?;
    for preset in defaults {
        if !guard.iter().any(|p| p.id == preset.id) {
            guard.push(preset);
        }
    }
    state.storage.save_profiles(&guard)?;
    Ok(guard.clone())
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

pub fn apply_profile_inner(
    profile_id: &str,
    display_id: u32,
    state: &SharedState,
) -> Result<ProfileApplyReport, String> {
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

    let mut steps = Vec::new();
    let mut applied_count = 0usize;
    let mut skipped_count = 0usize;

    if profile.set_as_main {
        let pos = state
            .auto_main_rule
            .lock()
            .map(|r| r.external_position.clone())
            .unwrap_or(ExternalPosition::Above);
        match set_main_display(display_id, &pos) {
            Ok(msg) => {
                applied_count += 1;
                steps.push(ProfileApplyStep {
                    label: "Main Display Promotion".to_string(),
                    applied: true,
                    detail: msg,
                });
            }
            Err(err) => {
                skipped_count += 1;
                steps.push(ProfileApplyStep {
                    label: "Main Display Promotion".to_string(),
                    applied: false,
                    detail: err,
                });
            }
        }
    }

    if let (Some(w), Some(h)) = (profile.target_width, profile.target_height) {
        let hz = profile.target_refresh_hz.unwrap_or(100.0);
        match set_display_mode(display_id, w, h, hz, profile.prefer_hidpi) {
            Ok(msg) => {
                applied_count += 1;
                steps.push(ProfileApplyStep {
                    label: format!("Mode {}×{} @ {:.0}Hz", w, h, hz),
                    applied: true,
                    detail: msg,
                });
            }
            Err(err) => {
                skipped_count += 1;
                steps.push(ProfileApplyStep {
                    label: format!("Mode {}×{} @ {:.0}Hz", w, h, hz),
                    applied: false,
                    detail: err,
                });
            }
        }
    }

    match apply_optical_lut(
        display_id,
        profile.brightness_percent,
        profile.warmth_percent,
        1.0,
        0,
    ) {
        Ok(()) => {
            if let Ok(mut guard) = state.soft_brightness.lock() {
                guard.insert(display_id, profile.brightness_percent);
            }
            if let Ok(mut guard) = state.soft_warmth.lock() {
                guard.insert(display_id, profile.warmth_percent);
            }
            applied_count += 1;
            steps.push(ProfileApplyStep {
                label: "Optical LUT (Luminance & Warmth)".to_string(),
                applied: true,
                detail: format!(
                    "{}% Luminance, {}% Eye-Care Warmth",
                    profile.brightness_percent, profile.warmth_percent
                ),
            });
        }
        Err(err) => {
            skipped_count += 1;
            steps.push(ProfileApplyStep {
                label: "Optical LUT (Luminance & Warmth)".to_string(),
                applied: false,
                detail: err,
            });
        }
    }

    // Apply any hardware VCP settings saved inside this profile safely
    if !profile.vcp_settings.is_empty() {
        if let Ok(mut guard) = state.displays.lock() {
            if let Some(disp) = guard.iter_mut().find(|d| d.display_id == display_id) {
                for entry in &profile.vcp_settings {
                    let resp = execute_validated_vcp_write(disp, entry.code, entry.value);
                    if resp.confirmed {
                        applied_count += 1;
                        steps.push(ProfileApplyStep {
                            label: format!("VCP {} ({})", entry.hex_code, entry.name),
                            applied: true,
                            detail: format!("Confirmed value {}", resp.confirmed_value.unwrap_or(entry.value)),
                        });
                    } else {
                        skipped_count += 1;
                        steps.push(ProfileApplyStep {
                            label: format!("VCP {} ({})", entry.hex_code, entry.name),
                            applied: false,
                            detail: resp.error.unwrap_or(resp.message),
                        });
                    }
                }
            }
        }
    }

    let summary = format!(
        "Applied {} action(s), skipped {} unsupported.",
        applied_count, skipped_count
    );

    push_event(
        &state.logs,
        "profile_apply",
        Some(profile.name.clone()),
        applied_count > 0,
        format!("Profile '{}': {}", profile.name, summary),
        None,
    );

    let _ = refresh_displays_inner(state);

    Ok(ProfileApplyReport {
        profile_id: profile.id,
        profile_name: profile.name,
        display_id,
        applied_count,
        skipped_count,
        steps,
        summary,
    })
}

#[tauri::command]
pub fn apply_profile(
    profile_id: String,
    display_id: u32,
    state: State<'_, Arc<SharedState>>,
) -> Result<ProfileApplyReport, String> {
    apply_profile_inner(&profile_id, display_id, &state)
}

#[tauri::command]
pub fn get_schedule(state: State<'_, Arc<SharedState>>) -> Result<CircadianSchedule, String> {
    state
        .schedule
        .lock()
        .map(|g| g.clone())
        .map_err(|_| "Lock poisoned".to_string())
}

#[tauri::command]
pub fn update_schedule(
    schedule: CircadianSchedule,
    state: State<'_, Arc<SharedState>>,
) -> Result<CircadianSchedule, String> {
    state.storage.save_schedule(&schedule)?;
    if let Ok(mut guard) = state.schedule.lock() {
        *guard = schedule.clone();
    }
    push_event(
        &state.logs,
        "schedule",
        None,
        true,
        if schedule.enabled {
            format!(
                "Day/Night Auto-Schedule enabled (Day {:02}:00 / Night {:02}:00).",
                schedule.day_hour, schedule.night_hour
            )
        } else {
            "Day/Night Auto-Schedule paused.".to_string()
        },
        None,
    );
    Ok(schedule)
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
