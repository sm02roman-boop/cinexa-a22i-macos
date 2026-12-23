use crate::models::{AppPreferences, AutoMainRule, DisplayProfile};
use std::fs;
use std::path::PathBuf;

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
        fs::read_to_string(self.dir.join("profiles.json"))
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default()
    }

    pub fn save_profiles(&self, profiles: &[DisplayProfile]) -> Result<(), String> {
        fs::create_dir_all(&self.dir).map_err(|e| e.to_string())?;
        let data = serde_json::to_string_pretty(profiles).map_err(|e| e.to_string())?;
        fs::write(self.dir.join("profiles.json"), data).map_err(|e| e.to_string())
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
