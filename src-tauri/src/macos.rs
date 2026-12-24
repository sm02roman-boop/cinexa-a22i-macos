use crate::models::{
    AutoMainMatchMode, AutoMainRule, BrightnessControlMode, DisplayModeItem, ExternalPosition,
    MacDisplay,
};
use std::collections::HashMap;

#[cfg(target_os = "macos")]
mod native {
    use super::*;
    use std::ffi::c_void;
    use std::process::Command;
    use std::ptr::{null, null_mut};

    pub type CGDirectDisplayID = u32;
    pub type CGDisplayConfigRef = *mut c_void;
    pub type CGDisplayModeRef = *mut c_void;
    pub type CFArrayRef = *const c_void;

    #[repr(C)]
    #[derive(Debug, Copy, Clone)]
    pub struct CGPoint {
        pub x: f64,
        pub y: f64,
    }

    #[repr(C)]
    #[derive(Debug, Copy, Clone)]
    pub struct CGSize {
        pub width: f64,
        pub height: f64,
    }

    #[repr(C)]
    #[derive(Debug, Copy, Clone)]
    pub struct CGRect {
        pub origin: CGPoint,
        pub size: CGSize,
    }

    const K_CG_CONFIGURE_PERMANENTLY: u32 = 2;

    #[link(name = "CoreGraphics", kind = "framework")]
    extern "C" {
        fn CGGetActiveDisplayList(
            max_displays: u32,
            active_displays: *mut CGDirectDisplayID,
            display_count: *mut u32,
        ) -> i32;
        fn CGDisplayBounds(display: CGDirectDisplayID) -> CGRect;
        fn CGDisplayScreenSize(display: CGDirectDisplayID) -> CGSize;
        fn CGDisplayIsMain(display: CGDirectDisplayID) -> u32;
        fn CGDisplayIsBuiltin(display: CGDirectDisplayID) -> u32;
        fn CGDisplayIsOnline(display: CGDirectDisplayID) -> u32;
        fn CGDisplayMirrorsDisplay(display: CGDirectDisplayID) -> CGDirectDisplayID;
        fn CGDisplayRotation(display: CGDirectDisplayID) -> f64;
        fn CGDisplayVendorNumber(display: CGDirectDisplayID) -> u32;
        fn CGDisplayModelNumber(display: CGDirectDisplayID) -> u32;
        fn CGDisplaySerialNumber(display: CGDirectDisplayID) -> u32;
        fn CGDisplayCopyDisplayMode(display: CGDirectDisplayID) -> CGDisplayModeRef;
        fn CGDisplayCopyAllDisplayModes(
            display: CGDirectDisplayID,
            options: *const c_void,
        ) -> CFArrayRef;
        fn CGDisplayModeGetWidth(mode: CGDisplayModeRef) -> usize;
        fn CGDisplayModeGetHeight(mode: CGDisplayModeRef) -> usize;
        fn CGDisplayModeGetPixelWidth(mode: CGDisplayModeRef) -> usize;
        fn CGDisplayModeGetPixelHeight(mode: CGDisplayModeRef) -> usize;
        fn CGDisplayModeGetRefreshRate(mode: CGDisplayModeRef) -> f64;
        fn CGDisplayModeRelease(mode: CGDisplayModeRef);
        fn CGBeginDisplayConfiguration(config: *mut CGDisplayConfigRef) -> i32;
        fn CGConfigureDisplayOrigin(
            config: CGDisplayConfigRef,
            display: CGDirectDisplayID,
            x: i32,
            y: i32,
        ) -> i32;
        fn CGConfigureDisplayMirrorOfDisplay(
            config: CGDisplayConfigRef,
            display: CGDirectDisplayID,
            master: CGDirectDisplayID,
        ) -> i32;
        fn CGConfigureDisplayWithDisplayMode(
            config: CGDisplayConfigRef,
            display: CGDirectDisplayID,
            mode: CGDisplayModeRef,
            options: *const c_void,
        ) -> i32;
        fn CGCompleteDisplayConfiguration(config: CGDisplayConfigRef, option: u32) -> i32;
        fn CGCancelDisplayConfiguration(config: CGDisplayConfigRef) -> i32;
        fn CGSetDisplayTransferByTable(
            display: CGDirectDisplayID,
            table_size: u32,
            red: *const f32,
            green: *const f32,
            blue: *const f32,
        ) -> i32;
        fn CGDisplayRestoreColorSyncSettings();
    }

    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        fn CFArrayGetCount(the_array: CFArrayRef) -> isize;
        fn CFArrayGetValueAtIndex(the_array: CFArrayRef, idx: isize) -> *const c_void;
        fn CFRelease(cf: *const c_void);
    }

    #[derive(Debug, Clone)]
    struct ProfilerDisplayMeta {
        name: String,
        connection_type: Option<String>,
        is_builtin: bool,
        via_hub: bool,
    }

    fn query_system_profiler_displays() -> Vec<ProfilerDisplayMeta> {
        let output = match Command::new("system_profiler")
            .args(["SPDisplaysDataType", "-json"])
            .output()
        {
            Ok(o) if o.status.success() => o,
            _ => return Vec::new(),
        };

        let parsed: serde_json::Value = match serde_json::from_slice(&output.stdout) {
            Ok(v) => v,
            Err(_) => return Vec::new(),
        };

        let mut results = Vec::new();
        if let Some(gpus) = parsed.get("SPDisplaysDataType").and_then(|v| v.as_array()) {
            for gpu in gpus {
                if let Some(ndrvs) = gpu.get("spdisplays_ndrvs").and_then(|v| v.as_array()) {
                    for d in ndrvs {
                        let name = d
                            .get("_name")
                            .and_then(|v| v.as_str())
                            .unwrap_or("External Display")
                            .to_string();
                        let conn_raw = d
                            .get("spdisplays_connection_type")
                            .and_then(|v| v.as_str())
                            .map(|s| s.to_string());
                        let is_builtin = conn_raw
                            .as_deref()
                            .map(|s| s.contains("internal"))
                            .unwrap_or(false)
                            || name.to_lowercase().contains("built-in")
                            || name.to_lowercase().contains("color lcd");
                        let connection_type = conn_raw.map(|c| {
                            if c.contains("internal") {
                                "Built-in Panel".to_string()
                            } else if c.contains("hdmi") {
                                "HDMI".to_string()
                            } else if c.contains("displayport") || c.contains("dp") {
                                "DisplayPort / USB-C".to_string()
                            } else {
                                c.replace("spdisplays_", "").to_uppercase()
                            }
                        });
                        // USB-C hubs typically surface as DisplayPort Alt-Mode or HDMI over DP bridge
                        let via_hub = !is_builtin
                            && connection_type
                                .as_deref()
                                .map(|c| c.contains("USB-C") || c.contains("HDMI"))
                                .unwrap_or(false);
                        results.push(ProfilerDisplayMeta {
                            name,
                            connection_type,
                            is_builtin,
                            via_hub,
                        });
                    }
                }
            }
        }
        results
    }

    pub fn enumerate_displays(
        soft_brightness: &HashMap<u32, u8>,
        soft_warmth: &HashMap<u32, u8>,
        soft_gamma: &HashMap<u32, f32>,
        soft_black_level: &HashMap<u32, i8>,
    ) -> Vec<MacDisplay> {
        let mut ids = [0u32; 16];
        let mut count: u32 = 0;
        unsafe {
            if CGGetActiveDisplayList(16, ids.as_mut_ptr(), &mut count) != 0 {
                return Vec::new();
            }
        }

        let profiler_meta = query_system_profiler_displays();
        let mut ext_meta_cursor = 0usize;
        let ext_metas: Vec<&ProfilerDisplayMeta> =
            profiler_meta.iter().filter(|m| !m.is_builtin).collect();
        let builtin_meta = profiler_meta.iter().find(|m| m.is_builtin);

        let mut displays = Vec::new();

        for &id in ids.iter().take(count as usize) {
            unsafe {
                let bounds = CGDisplayBounds(id);
                let size_mm = CGDisplayScreenSize(id);
                let is_main = CGDisplayIsMain(id) != 0;
                let is_builtin = CGDisplayIsBuiltin(id) != 0;
                let is_online = CGDisplayIsOnline(id) != 0;
                let is_mirroring = CGDisplayMirrorsDisplay(id) != 0;
                let rotation_degrees = (CGDisplayRotation(id).round() as u16) % 360;
                let vendor = CGDisplayVendorNumber(id);
                let model = CGDisplayModelNumber(id);
                let serial = CGDisplaySerialNumber(id);

                let current_mode = CGDisplayCopyDisplayMode(id);
                let (cur_w, cur_h, cur_pw, cur_ph, cur_hz) = if !current_mode.is_null() {
                    let w = CGDisplayModeGetWidth(current_mode);
                    let h = CGDisplayModeGetHeight(current_mode);
                    let pw = CGDisplayModeGetPixelWidth(current_mode);
                    let ph = CGDisplayModeGetPixelHeight(current_mode);
                    let hz = CGDisplayModeGetRefreshRate(current_mode);
                    CGDisplayModeRelease(current_mode);
                    (w, h, pw, ph, if hz > 0.0 { hz } else { 60.0 })
                } else {
                    (
                        bounds.size.width as usize,
                        bounds.size.height as usize,
                        bounds.size.width as usize,
                        bounds.size.height as usize,
                        60.0,
                    )
                };

                let mut modes = Vec::new();
                let mut seen_keys = std::collections::HashSet::new();
                let all_modes = CGDisplayCopyAllDisplayModes(id, null());
                if !all_modes.is_null() {
                    let mode_count = CFArrayGetCount(all_modes);
                    for i in 0..mode_count {
                        let m = CFArrayGetValueAtIndex(all_modes, i) as CGDisplayModeRef;
                        if m.is_null() {
                            continue;
                        }
                        let w = CGDisplayModeGetWidth(m);
                        let h = CGDisplayModeGetHeight(m);
                        let pw = CGDisplayModeGetPixelWidth(m);
                        let ph = CGDisplayModeGetPixelHeight(m);
                        let hz_raw = CGDisplayModeGetRefreshRate(m);
                        let hz = if hz_raw > 0.0 {
                            (hz_raw * 10.0).round() / 10.0
                        } else {
                            60.0
                        };
                        if w < 800 || h < 600 {
                            continue;
                        }
                        let scale = if w > 0 { pw as f64 / w as f64 } else { 1.0 };
                        let is_hidpi = scale >= 1.5;
                        let key = format!("{}x{}@{}@{}", w, h, if is_hidpi { "2x" } else { "1x" }, (hz * 10.0) as i32);
                        if !seen_keys.insert(key.clone()) {
                            continue;
                        }
                        let is_current = w == cur_w
                            && h == cur_h
                            && pw == cur_pw
                            && (hz - cur_hz).abs() < 0.8;
                        modes.push(DisplayModeItem {
                            id: key,
                            width: w,
                            height: h,
                            pixel_width: pw,
                            pixel_height: ph,
                            refresh_rate_hz: hz,
                            is_hidpi,
                            scale_factor: (scale * 100.0).round() / 100.0,
                            is_current,
                        });
                    }
                    CFRelease(all_modes);
                }

                modes.sort_by(|a, b| {
                    b.width
                        .cmp(&a.width)
                        .then_with(|| b.is_hidpi.cmp(&a.is_hidpi))
                        .then_with(|| {
                            b.refresh_rate_hz
                                .partial_cmp(&a.refresh_rate_hz)
                                .unwrap_or(std::cmp::Ordering::Equal)
                        })
                });

                let meta = if is_builtin {
                    builtin_meta
                } else {
                    let m = ext_metas.get(ext_meta_cursor).copied();
                    ext_meta_cursor += 1;
                    m
                };

                let name = meta
                    .map(|m| m.name.clone())
                    .unwrap_or_else(|| {
                        if is_builtin {
                            "Built-in Retina Display".to_string()
                        } else {
                            format!("External Display (0x{:04X})", model)
                        }
                    });

                let scale = if cur_w > 0 {
                    ((cur_pw as f64 / cur_w as f64) * 100.0).round() / 100.0
                } else {
                    1.0
                };
                let diag_mm = (size_mm.width.powi(2) + size_mm.height.powi(2)).sqrt();
                let diagonal_inches = ((diag_mm / 25.4) * 10.0).round() / 10.0;

                let brightness = *soft_brightness.get(&id).unwrap_or(&100);
                let warmth = *soft_warmth.get(&id).unwrap_or(&0);
                let gamma_lut = *soft_gamma.get(&id).unwrap_or(&1.0);
                let black_level_lut = *soft_black_level.get(&id).unwrap_or(&0);

                displays.push(MacDisplay {
                    display_id: id,
                    name,
                    model_hint: if !is_builtin {
                        Some("Walton CiNEXA A22i (WD215I09) Compatible".to_string())
                    } else {
                        None
                    },
                    vendor_id: format!("0x{:04X}", vendor),
                    model_id: format!("0x{:04X}", model),
                    serial_number: if serial == 0 {
                        "Not reported".to_string()
                    } else {
                        format!("0x{:08X}", serial)
                    },
                    is_main,
                    is_builtin,
                    is_online,
                    is_mirroring,
                    rotation_degrees,
                    connection_type: meta.and_then(|m| m.connection_type.clone()),
                    connected_via_hub: meta.map(|m| m.via_hub).unwrap_or(!is_builtin),
                    bounds_x: bounds.origin.x,
                    bounds_y: bounds.origin.y,
                    logical_width: cur_w,
                    logical_height: cur_h,
                    pixel_width: cur_pw,
                    pixel_height: cur_ph,
                    scale_factor: scale,
                    is_hidpi: scale >= 1.5,
                    refresh_rate_hz: (cur_hz * 10.0).round() / 10.0,
                    physical_width_mm: size_mm.width.round(),
                    physical_height_mm: size_mm.height.round(),
                    diagonal_inches,
                    ddc_supported: false,
                    ddc_transport: "Initializing".to_string(),
                    brightness_mode: BrightnessControlMode::SoftwareGamma,
                    brightness_percent: brightness,
                    contrast_percent: None,
                    warmth_percent: warmth,
                    gamma_lut,
                    black_level_lut,
                    volume_percent: None,
                    muted: None,
                    available_modes: modes,
                    vcp_features: Vec::new(),
                });
            }
        }

        displays
    }

    /// Promotes `target_id` to native macOS Main Display by setting its CoreGraphics origin to (0, 0)
    /// and neatly aligning all other active displays relative to it without overlap.
    pub fn set_main_display(
        target_id: u32,
        external_position: &ExternalPosition,
    ) -> Result<String, String> {
        let mut ids = [0u32; 16];
        let mut count: u32 = 0;
        unsafe {
            if CGGetActiveDisplayList(16, ids.as_mut_ptr(), &mut count) != 0 {
                return Err("CGGetActiveDisplayList failed.".to_string());
            }
        }
        let active: Vec<u32> = ids.iter().take(count as usize).copied().collect();
        if !active.contains(&target_id) {
            return Err(format!("Display ID {} is no longer active.", target_id));
        }

        unsafe {
            let target_bounds = CGDisplayBounds(target_id);
            let tw = target_bounds.size.width.round() as i32;
            let th = target_bounds.size.height.round() as i32;

            let mut config: CGDisplayConfigRef = null_mut();
            let err = CGBeginDisplayConfiguration(&mut config);
            if err != 0 || config.is_null() {
                return Err(format!("CGBeginDisplayConfiguration failed (CGError {err})."));
            }

            // Origin (0, 0) natively designates the macOS Main Display (menu bar + Dock)
            if CGConfigureDisplayOrigin(config, target_id, 0, 0) != 0 {
                let _ = CGCancelDisplayConfiguration(config);
                return Err("Failed to configure target display origin to (0, 0).".to_string());
            }

            let mut side_offset_x = tw;
            for &other_id in &active {
                if other_id == target_id {
                    continue;
                }
                let ob = CGDisplayBounds(other_id);
                let ow = ob.size.width.round() as i32;
                let oh = ob.size.height.round() as i32;

                // Position other display opposite to where target (external) sits
                let (ox, oy) = match external_position {
                    ExternalPosition::Above => ((tw - ow) / 2, th),
                    ExternalPosition::Below => ((tw - ow) / 2, -oh),
                    ExternalPosition::Left => (side_offset_x, (th - oh) / 2),
                    ExternalPosition::Right => (-ow, (th - oh) / 2),
                };
                if matches!(external_position, ExternalPosition::Left) {
                    side_offset_x += ow;
                }

                if CGConfigureDisplayOrigin(config, other_id, ox, oy) != 0 {
                    let _ = CGCancelDisplayConfiguration(config);
                    return Err(format!(
                        "Failed to align secondary display {} relative to Main.",
                        other_id
                    ));
                }
            }

            let commit = CGCompleteDisplayConfiguration(config, K_CG_CONFIGURE_PERMANENTLY);
            if commit != 0 {
                return Err(format!(
                    "CGCompleteDisplayConfiguration failed (CGError {commit})."
                ));
            }
        }

        Ok(format!(
            "Display {} promoted to macOS Main Display (origin 0,0).",
            target_id
        ))
    }

    pub fn set_display_mode(
        display_id: u32,
        width: usize,
        height: usize,
        refresh_hz: f64,
        prefer_hidpi: bool,
    ) -> Result<String, String> {
        unsafe {
            let all_modes = CGDisplayCopyAllDisplayModes(display_id, null());
            if all_modes.is_null() {
                return Err("Unable to query CoreGraphics display modes.".to_string());
            }
            let count = CFArrayGetCount(all_modes);
            let mut matched: CGDisplayModeRef = null_mut();

            for i in 0..count {
                let m = CFArrayGetValueAtIndex(all_modes, i) as CGDisplayModeRef;
                if m.is_null() {
                    continue;
                }
                let w = CGDisplayModeGetWidth(m);
                let h = CGDisplayModeGetHeight(m);
                let pw = CGDisplayModeGetPixelWidth(m);
                let hz_raw = CGDisplayModeGetRefreshRate(m);
                let hz = if hz_raw > 0.0 { hz_raw } else { 60.0 };
                let is_hidpi = w > 0 && (pw as f64 / w as f64) >= 1.5;

                if w == width && h == height && (hz - refresh_hz).abs() < 1.0 && is_hidpi == prefer_hidpi {
                    matched = m;
                    break;
                }
            }

            if matched.is_null() {
                // Fallback match without strict HiDPI flag
                for i in 0..count {
                    let m = CFArrayGetValueAtIndex(all_modes, i) as CGDisplayModeRef;
                    if m.is_null() {
                        continue;
                    }
                    let w = CGDisplayModeGetWidth(m);
                    let h = CGDisplayModeGetHeight(m);
                    let hz_raw = CGDisplayModeGetRefreshRate(m);
                    let hz = if hz_raw > 0.0 { hz_raw } else { 60.0 };
                    if w == width && h == height && (hz - refresh_hz).abs() < 1.0 {
                        matched = m;
                        break;
                    }
                }
            }

            if matched.is_null() {
                CFRelease(all_modes);
                return Err(format!(
                    "Requested mode {}x{} @ {:.0}Hz is not supported by display {}.",
                    width, height, refresh_hz, display_id
                ));
            }

            let mut config: CGDisplayConfigRef = null_mut();
            if CGBeginDisplayConfiguration(&mut config) != 0 || config.is_null() {
                CFRelease(all_modes);
                return Err("CGBeginDisplayConfiguration failed.".to_string());
            }

            let cfg_err = CGConfigureDisplayWithDisplayMode(config, display_id, matched, null());
            if cfg_err != 0 {
                let _ = CGCancelDisplayConfiguration(config);
                CFRelease(all_modes);
                return Err(format!(
                    "CGConfigureDisplayWithDisplayMode failed (CGError {cfg_err})."
                ));
            }

            let commit = CGCompleteDisplayConfiguration(config, K_CG_CONFIGURE_PERMANENTLY);
            CFRelease(all_modes);
            if commit != 0 {
                return Err(format!(
                    "CGCompleteDisplayConfiguration failed (CGError {commit})."
                ));
            }
        }

        Ok(format!(
            "Applied {}x{} @ {:.0}Hz{} on display {}.",
            width,
            height,
            refresh_hz,
            if prefer_hidpi { " (HiDPI)" } else { "" },
            display_id
        ))
    }

    /// BetterDisplay-style 256-entry CoreGraphics RGB LUT:
    /// Combines Software Brightness Dimming, Low-Blue-Light Warmth, Gamma Curve (0.60..2.20),
    /// and Shadow/Black-Level Lift (-25..+25) directly on GPU hardware LUT (zero CPU cost).
    pub fn apply_optical_lut(
        display_id: u32,
        brightness_percent: u8,
        warmth_percent: u8,
        gamma: f32,
        black_level: i8,
    ) -> Result<(), String> {
        const TABLE_SIZE: usize = 256;
        let b = (brightness_percent.clamp(15, 100) as f32) / 100.0;
        let w = (warmth_percent.clamp(0, 100) as f32) / 100.0;
        let g_exp = 1.0 / gamma.clamp(0.60, 2.20);
        let bl_shift = (black_level.clamp(-25, 25) as f32) / 100.0;

        let r_scale = b;
        let g_scale = b * (1.0 - 0.14 * w);
        let b_scale = b * (1.0 - 0.42 * w);

        let mut red = [0.0f32; TABLE_SIZE];
        let mut green = [0.0f32; TABLE_SIZE];
        let mut blue = [0.0f32; TABLE_SIZE];

        for i in 0..TABLE_SIZE {
            let linear = i as f32 / (TABLE_SIZE - 1) as f32;
            // Apply gamma transfer curve + smooth shadow/black-level toe lift
            let curved = linear.powf(g_exp);
            let toned = if bl_shift >= 0.0 {
                (curved * (1.0 - bl_shift) + bl_shift).clamp(0.0, 1.0)
            } else {
                ((curved + bl_shift) / (1.0 + bl_shift).max(0.1)).clamp(0.0, 1.0)
            };
            red[i] = (toned * r_scale).clamp(0.0, 1.0);
            green[i] = (toned * g_scale).clamp(0.0, 1.0);
            blue[i] = (toned * b_scale).clamp(0.0, 1.0);
        }

        unsafe {
            let err = CGSetDisplayTransferByTable(
                display_id,
                TABLE_SIZE as u32,
                red.as_ptr(),
                green.as_ptr(),
                blue.as_ptr(),
            );
            if err != 0 {
                return Err(format!("CGSetDisplayTransferByTable failed (CGError {err})."));
            }
        }
        Ok(())
    }

    pub fn restore_colorsync_gamma() {
        unsafe {
            CGDisplayRestoreColorSyncSettings();
        }
    }

    pub fn set_display_mirroring(
        secondary_id: u32,
        master_id: Option<u32>,
    ) -> Result<String, String> {
        unsafe {
            let mut config: CGDisplayConfigRef = null_mut();
            if CGBeginDisplayConfiguration(&mut config) != 0 || config.is_null() {
                return Err("CGBeginDisplayConfiguration failed.".to_string());
            }
            let target_master = master_id.unwrap_or(0);
            let err = CGConfigureDisplayMirrorOfDisplay(config, secondary_id, target_master);
            if err != 0 {
                let _ = CGCancelDisplayConfiguration(config);
                return Err(format!(
                    "CGConfigureDisplayMirrorOfDisplay failed (CGError {err})."
                ));
            }
            let commit = CGCompleteDisplayConfiguration(config, K_CG_CONFIGURE_PERMANENTLY);
            if commit != 0 {
                return Err(format!(
                    "CGCompleteDisplayConfiguration failed (CGError {commit})."
                ));
            }
        }
        Ok(match master_id {
            Some(m) => format!("Mirrored display {} onto master display {}.", secondary_id, m),
            None => format!("Switched display {} to Extended Desktop mode.", secondary_id),
        })
    }
}

#[cfg(not(target_os = "macos"))]
mod native {
    use super::*;

    pub fn enumerate_displays(
        _soft_brightness: &HashMap<u32, u8>,
        _soft_warmth: &HashMap<u32, u8>,
        _soft_gamma: &HashMap<u32, f32>,
        _soft_black_level: &HashMap<u32, i8>,
    ) -> Vec<MacDisplay> {
        Vec::new()
    }

    pub fn set_main_display(
        _target_id: u32,
        _external_position: &ExternalPosition,
    ) -> Result<String, String> {
        Err("macOS CoreGraphics APIs are only available on macOS.".to_string())
    }

    pub fn set_display_mode(
        _display_id: u32,
        _width: usize,
        _height: usize,
        _refresh_hz: f64,
        _prefer_hidpi: bool,
    ) -> Result<String, String> {
        Err("macOS CoreGraphics APIs are only available on macOS.".to_string())
    }

    pub fn apply_optical_lut(
        _display_id: u32,
        _brightness_percent: u8,
        _warmth_percent: u8,
        _gamma: f32,
        _black_level: i8,
    ) -> Result<(), String> {
        Err("macOS CoreGraphics gamma control is only available on macOS.".to_string())
    }

    pub fn restore_colorsync_gamma() {}

    pub fn set_display_mirroring(
        _secondary_id: u32,
        _master_id: Option<u32>,
    ) -> Result<String, String> {
        Err("Display mirroring requires macOS CoreGraphics.".to_string())
    }
}

pub use native::{
    apply_optical_lut, enumerate_displays, restore_colorsync_gamma,
    set_display_mirroring, set_display_mode, set_main_display,
};

pub fn matches_auto_main_rule(display: &MacDisplay, rule: &AutoMainRule) -> bool {
    if display.is_builtin || !display.is_online {
        return false;
    }
    match rule.match_mode {
        AutoMainMatchMode::AnyExternal => true,
        AutoMainMatchMode::PinnedDisplay => rule.pinned_display_id == Some(display.display_id),
        AutoMainMatchMode::ModelKeywords => {
            let haystack = format!(
                "{} {} {}",
                display.name,
                display.vendor_id,
                display.model_id
            )
            .to_lowercase();
            let keywords: Vec<String> = rule
                .model_keywords
                .split(',')
                .map(|k| k.trim().to_lowercase())
                .filter(|k| !k.is_empty())
                .collect();
            if keywords.is_empty() {
                true
            } else {
                keywords.iter().any(|kw| haystack.contains(kw))
            }
        }
    }
}
