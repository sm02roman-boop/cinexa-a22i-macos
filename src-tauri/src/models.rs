use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ExternalPosition {
    Above,
    Left,
    Right,
    Below,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AutoMainMatchMode {
    ModelKeywords,
    AnyExternal,
    PinnedDisplay,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum BrightnessControlMode {
    HardwareDdc,
    SoftwareGamma,
    Unavailable,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum VcpCategory {
    Picture,
    Color,
    Input,
    Audio,
    Display,
    System,
    Vendor,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AccessStatus {
    Supported,
    Unsupported,
    Unverified,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ValidationStatus {
    Verified,
    ReadOnly,
    RestrictedVendor,
    Unverified,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VcpNamedValue {
    pub code: u32,
    pub hex_code: String,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VcpFeature {
    pub code: u8,
    pub hex_code: String,
    pub name: String,
    pub description: String,
    pub category: VcpCategory,
    pub current_value: Option<u32>,
    pub min_value: Option<u32>,
    pub max_value: Option<u32>,
    pub read_status: AccessStatus,
    pub write_status: AccessStatus,
    pub vendor_specific: bool,
    pub supported_values: Vec<VcpNamedValue>,
    pub validation_status: ValidationStatus,
    pub last_hardware_response: Option<String>,
    pub last_error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VcpWriteResponse {
    pub confirmed: bool,
    pub display_id: u32,
    pub code: u8,
    pub hex_code: String,
    pub requested_value: u32,
    pub confirmed_value: Option<u32>,
    pub message: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DdcProbeResult {
    pub display_id: u32,
    pub ddc_responsive: bool,
    pub core_graphics_ok: bool,
    pub transport: String,
    pub latency_ms: u64,
    pub readable_features: usize,
    pub writable_features: usize,
    pub summary: String,
    pub error: Option<String>,
    pub tested_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DisplayModeItem {
    pub id: String,
    pub width: usize,
    pub height: usize,
    pub pixel_width: usize,
    pub pixel_height: usize,
    pub refresh_rate_hz: f64,
    pub is_hidpi: bool,
    pub scale_factor: f64,
    pub is_current: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MacDisplay {
    pub display_id: u32,
    pub name: String,
    pub model_hint: Option<String>,
    pub vendor_id: String,
    pub model_id: String,
    pub serial_number: String,
    pub is_main: bool,
    pub is_builtin: bool,
    pub is_online: bool,
    pub is_mirroring: bool,
    pub rotation_degrees: u16,
    pub connection_type: Option<String>,
    pub connected_via_hub: bool,
    pub bounds_x: f64,
    pub bounds_y: f64,
    pub logical_width: usize,
    pub logical_height: usize,
    pub pixel_width: usize,
    pub pixel_height: usize,
    pub scale_factor: f64,
    pub is_hidpi: bool,
    pub refresh_rate_hz: f64,
    pub physical_width_mm: f64,
    pub physical_height_mm: f64,
    pub diagonal_inches: f64,
    pub ddc_supported: bool,
    pub ddc_transport: String,
    pub brightness_mode: BrightnessControlMode,
    pub brightness_percent: u8,
    pub contrast_percent: Option<u8>,
    pub warmth_percent: u8,
    pub gamma_lut: f32,
    pub black_level_lut: i8,
    pub volume_percent: Option<u8>,
    pub muted: Option<bool>,
    pub available_modes: Vec<DisplayModeItem>,
    pub vcp_features: Vec<VcpFeature>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AutoMainRule {
    pub enabled: bool,
    pub match_mode: AutoMainMatchMode,
    pub model_keywords: String,
    pub pinned_display_id: Option<u32>,
    pub external_position: ExternalPosition,
    pub settle_delay_ms: u64,
    pub apply_profile_on_connect: Option<String>,
    pub auto_unmirror_on_connect: bool,
    pub configuration_protection: bool,
    pub restore_builtin_on_disconnect: bool,
}

impl Default for AutoMainRule {
    fn default() -> Self {
        Self {
            enabled: true,
            match_mode: AutoMainMatchMode::ModelKeywords,
            model_keywords: "WD215I09,CiNEXA,A22i,Walton".to_string(),
            pinned_display_id: None,
            external_position: ExternalPosition::Above,
            settle_delay_ms: 1800,
            apply_profile_on_connect: None,
            auto_unmirror_on_connect: true,
            configuration_protection: false,
            restore_builtin_on_disconnect: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileVcpEntry {
    pub code: u8,
    pub hex_code: String,
    pub name: String,
    pub value: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DisplayProfile {
    pub id: String,
    pub name: String,
    pub description: String,
    pub badge: String,
    pub target_width: Option<usize>,
    pub target_height: Option<usize>,
    pub target_refresh_hz: Option<f64>,
    pub prefer_hidpi: bool,
    pub brightness_percent: u8,
    pub warmth_percent: u8,
    pub volume_percent: Option<u8>,
    pub set_as_main: bool,
    #[serde(default)]
    pub vcp_settings: Vec<ProfileVcpEntry>,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileApplyStep {
    pub label: String,
    pub applied: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileApplyReport {
    pub profile_id: String,
    pub profile_name: String,
    pub display_id: u32,
    pub applied_count: usize,
    pub skipped_count: usize,
    pub steps: Vec<ProfileApplyStep>,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HubEventLog {
    pub id: String,
    pub timestamp: String,
    pub kind: String,
    pub display_name: Option<String>,
    pub success: bool,
    pub summary: String,
    pub detail: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppPreferences {
    pub launch_at_login: bool,
    pub keep_in_menu_bar: bool,
    pub poll_interval_ms: u64,
    pub prefer_hardware_ddc: bool,
    pub smooth_software_dimming: bool,
    pub eye_care_warmth_max: u8,
}

impl Default for AppPreferences {
    fn default() -> Self {
        Self {
            launch_at_login: false,
            keep_in_menu_bar: true,
            poll_interval_ms: 1200,
            prefer_hardware_ddc: true,
            smooth_software_dimming: true,
            eye_care_warmth_max: 60,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CircadianSchedule {
    pub enabled: bool,
    pub day_hour: u8,
    pub day_profile_id: String,
    pub night_hour: u8,
    pub night_profile_id: String,
    pub last_applied_slot: Option<String>,
}

impl Default for CircadianSchedule {
    fn default() -> Self {
        Self {
            enabled: false,
            day_hour: 7,
            day_profile_id: "preset-studio-desk".to_string(),
            night_hour: 20,
            night_profile_id: "preset-midnight-darkroom".to_string(),
            last_applied_slot: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppMetadata {
    pub name: String,
    pub subtitle: String,
    pub target_monitor: String,
    pub version: String,
    pub release_channel: String,
    pub target_triple: String,
    pub build_profile: String,
    pub runtime_platform: String,
    pub core_graphics_active: bool,
    pub ddc_engine: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticSnapshot {
    pub generated_at: String,
    pub metadata: AppMetadata,
    pub auto_main_rule: AutoMainRule,
    pub preferences: AppPreferences,
    pub displays: Vec<MacDisplay>,
    pub event_logs: Vec<HubEventLog>,
}
