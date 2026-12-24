use crate::models::{
    AppPreferences, AutoMainRule, CircadianSchedule, DisplayProfile, ProfileVcpEntry,
};
use chrono::Utc;
use std::fs;
use std::path::PathBuf;

pub fn default_wd215i09_profiles() -> Vec<DisplayProfile> {
    let now = Utc::now().to_rfc3339();
    vec![
        DisplayProfile {
            id: "preset-studio-desk".to_string(),
            name: "Studio Desk · 100Hz".to_string(),
            description: "Balanced daytime calibration for everyday macOS productivity on CiNEXA A22i.".to_string(),
            badge: "Desk".to_string(),
            target_width: Some(1920),
            target_height: Some(1080),
            target_refresh_hz: Some(100.0),
            prefer_hidpi: false,
            brightness_percent: 85,
            warmth_percent: 10,
            volume_percent: Some(50),
            set_as_main: true,
            vcp_settings: vec![
                ProfileVcpEntry { code: 0x10, hex_code: "0x10".into(), name: "Hardware Backlight Brightness".into(), value: 85 },
                ProfileVcpEntry { code: 0x12, hex_code: "0x12".into(), name: "Hardware Contrast".into(), value: 52 },
                ProfileVcpEntry { code: 0x14, hex_code: "0x14".into(), name: "Color Temperature Preset".into(), value: 0x05 },
                ProfileVcpEntry { code: 0x87, hex_code: "0x87".into(), name: "Sharpness".into(), value: 2 },
                ProfileVcpEntry { code: 0x62, hex_code: "0x62".into(), name: "Built-in Speaker Volume".into(), value: 50 },
            ],
            updated_at: now.clone(),
        },
        DisplayProfile {
            id: "preset-deep-coding".to_string(),
            name: "Deep Coding · Eye-Care".to_string(),
            description: "Crisp text sharpness with warm Low Blue Light tuning for long IDE sessions.".to_string(),
            badge: "Coding".to_string(),
            target_width: Some(1920),
            target_height: Some(1080),
            target_refresh_hz: Some(100.0),
            prefer_hidpi: false,
            brightness_percent: 68,
            warmth_percent: 32,
            volume_percent: Some(35),
            set_as_main: true,
            vcp_settings: vec![
                ProfileVcpEntry { code: 0x10, hex_code: "0x10".into(), name: "Hardware Backlight Brightness".into(), value: 68 },
                ProfileVcpEntry { code: 0x12, hex_code: "0x12".into(), name: "Hardware Contrast".into(), value: 50 },
                ProfileVcpEntry { code: 0x14, hex_code: "0x14".into(), name: "Color Temperature Preset".into(), value: 0x04 },
                ProfileVcpEntry { code: 0x87, hex_code: "0x87".into(), name: "Sharpness".into(), value: 3 },
                ProfileVcpEntry { code: 0x62, hex_code: "0x62".into(), name: "Built-in Speaker Volume".into(), value: 35 },
            ],
            updated_at: now.clone(),
        },
        DisplayProfile {
            id: "preset-competitive-gaming".to_string(),
            name: "Competitive Gaming · 100Hz".to_string(),
            description: "High luminance, punchy contrast, native white point, and crisp edge clarity.".to_string(),
            badge: "Gaming".to_string(),
            target_width: Some(1920),
            target_height: Some(1080),
            target_refresh_hz: Some(100.0),
            prefer_hidpi: false,
            brightness_percent: 96,
            warmth_percent: 0,
            volume_percent: Some(75),
            set_as_main: true,
            vcp_settings: vec![
                ProfileVcpEntry { code: 0x10, hex_code: "0x10".into(), name: "Hardware Backlight Brightness".into(), value: 96 },
                ProfileVcpEntry { code: 0x12, hex_code: "0x12".into(), name: "Hardware Contrast".into(), value: 62 },
                ProfileVcpEntry { code: 0x14, hex_code: "0x14".into(), name: "Color Temperature Preset".into(), value: 0x02 },
                ProfileVcpEntry { code: 0x87, hex_code: "0x87".into(), name: "Sharpness".into(), value: 3 },
                ProfileVcpEntry { code: 0x62, hex_code: "0x62".into(), name: "Built-in Speaker Volume".into(), value: 75 },
            ],
            updated_at: now.clone(),
        },
        DisplayProfile {
            id: "preset-cinema-media".to_string(),
            name: "Cinema & Media".to_string(),
            description: "Rich sRGB color accuracy, deeper contrast, and boosted 2W×2 speaker audio.".to_string(),
            badge: "Media".to_string(),
            target_width: Some(1920),
            target_height: Some(1080),
            target_refresh_hz: Some(100.0),
            prefer_hidpi: false,
            brightness_percent: 80,
            warmth_percent: 18,
            volume_percent: Some(85),
            set_as_main: true,
            vcp_settings: vec![
                ProfileVcpEntry { code: 0x10, hex_code: "0x10".into(), name: "Hardware Backlight Brightness".into(), value: 80 },
                ProfileVcpEntry { code: 0x12, hex_code: "0x12".into(), name: "Hardware Contrast".into(), value: 60 },
                ProfileVcpEntry { code: 0x14, hex_code: "0x14".into(), name: "Color Temperature Preset".into(), value: 0x01 },
                ProfileVcpEntry { code: 0x87, hex_code: "0x87".into(), name: "Sharpness".into(), value: 2 },
                ProfileVcpEntry { code: 0x62, hex_code: "0x62".into(), name: "Built-in Speaker Volume".into(), value: 85 },
            ],
            updated_at: now.clone(),
        },
        DisplayProfile {
            id: "preset-reading-docs".to_string(),
            name: "Reading & Docs".to_string(),
            description: "Paper-like gentle luminance with warm Eye-Care spectrum to minimize eye strain.".to_string(),
            badge: "Reading".to_string(),
            target_width: Some(1920),
            target_height: Some(1080),
            target_refresh_hz: Some(100.0),
            prefer_hidpi: false,
            brightness_percent: 58,
            warmth_percent: 48,
            volume_percent: Some(25),
            set_as_main: true,
            vcp_settings: vec![
                ProfileVcpEntry { code: 0x10, hex_code: "0x10".into(), name: "Hardware Backlight Brightness".into(), value: 58 },
                ProfileVcpEntry { code: 0x12, hex_code: "0x12".into(), name: "Hardware Contrast".into(), value: 46 },
                ProfileVcpEntry { code: 0x14, hex_code: "0x14".into(), name: "Color Temperature Preset".into(), value: 0x04 },
                ProfileVcpEntry { code: 0x87, hex_code: "0x87".into(), name: "Sharpness".into(), value: 2 },
                ProfileVcpEntry { code: 0x62, hex_code: "0x62".into(), name: "Built-in Speaker Volume".into(), value: 25 },
            ],
            updated_at: now.clone(),
        },
        DisplayProfile {
            id: "preset-midnight-darkroom".to_string(),
            name: "Midnight Darkroom".to_string(),
            description: "Ultra-low glare dimming and strong amber warmth for late-night room use.".to_string(),
            badge: "Night".to_string(),
            target_width: Some(1920),
            target_height: Some(1080),
            target_refresh_hz: Some(100.0),
            prefer_hidpi: false,
            brightness_percent: 35,
            warmth_percent: 62,
            volume_percent: Some(20),
            set_as_main: true,
            vcp_settings: vec![
                ProfileVcpEntry { code: 0x10, hex_code: "0x10".into(), name: "Hardware Backlight Brightness".into(), value: 35 },
                ProfileVcpEntry { code: 0x12, hex_code: "0x12".into(), name: "Hardware Contrast".into(), value: 44 },
                ProfileVcpEntry { code: 0x14, hex_code: "0x14".into(), name: "Color Temperature Preset".into(), value: 0x04 },
                ProfileVcpEntry { code: 0x87, hex_code: "0x87".into(), name: "Sharpness".into(), value: 2 },
                ProfileVcpEntry { code: 0x62, hex_code: "0x62".into(), name: "Built-in Speaker Volume".into(), value: 20 },
            ],
            updated_at: now,
        },
    ]
}

pub struct Storage {
    dir: PathBuf,
}

impl Storage {
    pub fn new(dir: PathBuf) -> Self {
        let _ = fs::create_dir_all(&dir);
        Self { dir }
    }

    pub fn load_auto_main_rule(&self) -> AutoMainRule {
        fs::read_to_string(self.dir.join("auto_main_rule.json"))
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default()
    }

    pub fn save_auto_main_rule(&self, rule: &AutoMainRule) -> Result<(), String> {
        fs::create_dir_all(&self.dir).map_err(|e| e.to_string())?;
        let data = serde_json::to_string_pretty(rule).map_err(|e| e.to_string())?;
        fs::write(self.dir.join("auto_main_rule.json"), data).map_err(|e| e.to_string())
    }

    pub fn load_preferences(&self) -> AppPreferences {
        fs::read_to_string(self.dir.join("preferences.json"))
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default()
    }

    pub fn save_preferences(&self, prefs: &AppPreferences) -> Result<(), String> {
        fs::create_dir_all(&self.dir).map_err(|e| e.to_string())?;
        let data = serde_json::to_string_pretty(prefs).map_err(|e| e.to_string())?;
        fs::write(self.dir.join("preferences.json"), data).map_err(|e| e.to_string())
    }

    pub fn load_profiles(&self) -> Vec<DisplayProfile> {
        let loaded: Vec<DisplayProfile> = fs::read_to_string(self.dir.join("profiles.json"))
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();
        if loaded.is_empty() {
            let defaults = default_wd215i09_profiles();
            let _ = self.save_profiles(&defaults);
            defaults
        } else {
            loaded
        }
    }

    pub fn save_profiles(&self, profiles: &[DisplayProfile]) -> Result<(), String> {
        fs::create_dir_all(&self.dir).map_err(|e| e.to_string())?;
        let data = serde_json::to_string_pretty(profiles).map_err(|e| e.to_string())?;
        fs::write(self.dir.join("profiles.json"), data).map_err(|e| e.to_string())
    }

    pub fn load_schedule(&self) -> CircadianSchedule {
        fs::read_to_string(self.dir.join("schedule.json"))
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default()
    }

    pub fn save_schedule(&self, schedule: &CircadianSchedule) -> Result<(), String> {
        fs::create_dir_all(&self.dir).map_err(|e| e.to_string())?;
        let data = serde_json::to_string_pretty(schedule).map_err(|e| e.to_string())?;
        fs::write(self.dir.join("schedule.json"), data).map_err(|e| e.to_string())
    }
}

#[cfg(target_os = "macos")]
pub fn sync_macos_launch_agent(enabled: bool) -> Result<(), String> {
    let home = std::env::var("HOME").map_err(|_| "Could not resolve HOME directory.".to_string())?;
    let agents_dir = PathBuf::from(home).join("Library/LaunchAgents");
    let plist_path = agents_dir.join("com.cinexa.studio.plist");

    if !enabled {
        let _ = fs::remove_file(&plist_path);
        return Ok(());
    }

    fs::create_dir_all(&agents_dir).map_err(|e| e.to_string())?;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let plist = format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.cinexa.studio</string>
  <key>ProgramArguments</key>
  <array>
    <string>{}</string>
  </array>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <false/>
</dict>
</plist>
"#,
        exe.display()
    );
    fs::write(&plist_path, plist).map_err(|e| e.to_string())
}

#[cfg(not(target_os = "macos"))]
pub fn sync_macos_launch_agent(_enabled: bool) -> Result<(), String> {
    Ok(())
}
