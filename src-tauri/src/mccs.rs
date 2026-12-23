use crate::models::{VcpCategory, VcpNamedValue};

#[derive(Debug, Clone)]
pub struct VcpSpec {
    pub code: u8,
    pub name: &'static str,
    pub description: &'static str,
    pub category: VcpCategory,
    pub read_only: bool,
    pub discrete_values: &'static [(u32, &'static str)],
}

pub fn format_hex(code: u8) -> String {
    format!("0x{:02X}", code)
}

pub fn is_vendor_code(code: u8) -> bool {
    code >= 0xE0
}

pub const STANDARD_PROBE_CATALOG: &[VcpSpec] = &[
    VcpSpec {
        code: 0x10,
        name: "Hardware Backlight Brightness",
        description: "Controls monitor LED backlight luminance directly in display firmware.",
        category: VcpCategory::Picture,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0x12,
        name: "Hardware Contrast",
        description: "Controls dynamic luminance ratio between white peak and black floor.",
        category: VcpCategory::Picture,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0x14,
        name: "Color Temperature Preset",
        description: "Selects hardware color temperature / white-point preset.",
        category: VcpCategory::Color,
        read_only: false,
        discrete_values: &[
            (0x01, "sRGB"),
            (0x02, "Display Native"),
            (0x04, "5000K (Warm)"),
            (0x05, "6500K (Standard)"),
            (0x06, "7500K"),
            (0x08, "9300K (Cool)"),
            (0x0B, "User 1"),
        ],
    },
    VcpSpec {
        code: 0x16,
        name: "Video Gain: Red",
        description: "Hardware white-balance red channel drive gain.",
        category: VcpCategory::Color,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0x18,
        name: "Video Gain: Green",
        description: "Hardware white-balance green channel drive gain.",
        category: VcpCategory::Color,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0x1A,
        name: "Video Gain: Blue",
        description: "Hardware white-balance blue channel drive gain.",
        category: VcpCategory::Color,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0x60,
        name: "Input Source",
        description: "Switches active CiNEXA A22i video port (HDMI, DisplayPort, USB-C, VGA).",
        category: VcpCategory::Input,
        read_only: false,
        discrete_values: &[
            (0x01, "VGA"),
            (0x0F, "DisplayPort"),
            (0x11, "HDMI-1"),
            (0x12, "HDMI-2"),
            (0x1B, "USB-C"),
        ],
    },
    VcpSpec {
        code: 0x62,
        name: "Built-in Speaker Volume",
        description: "Controls CiNEXA A22i dual 2W internal speakers & line-out level.",
        category: VcpCategory::Audio,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0x6C,
        name: "RGB Black Level: Red",
        description: "Hardware red channel black-level offset.",
        category: VcpCategory::Color,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0x6E,
        name: "RGB Black Level: Green",
        description: "Hardware green channel black-level offset.",
        category: VcpCategory::Color,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0x70,
        name: "RGB Black Level: Blue",
        description: "Hardware blue channel black-level offset.",
        category: VcpCategory::Color,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0x72,
        name: "Hardware Gamma",
        description: "Controls monitor electro-optical gamma curve.",
        category: VcpCategory::Picture,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0x86,
        name: "Display Scaling / Aspect",
        description: "Selects panel aspect ratio scaling mode.",
        category: VcpCategory::Display,
        read_only: false,
        discrete_values: &[
            (0x01, "No Scaling (1:1)"),
            (0x02, "Aspect Fit"),
            (0x05, "Full Screen"),
        ],
    },
    VcpSpec {
        code: 0x87,
        name: "Sharpness",
        description: "Adjusts hardware edge-enhancement filter strength.",
        category: VcpCategory::Picture,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0x8A,
        name: "Color Saturation",
        description: "Controls hardware chromatic saturation intensity.",
        category: VcpCategory::Color,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0x8D,
        name: "Audio Mute",
        description: "Mutes or unmutes CiNEXA A22i built-in speakers.",
        category: VcpCategory::Audio,
        read_only: false,
        discrete_values: &[(0x01, "Muted"), (0x02, "Unmuted")],
    },
    VcpSpec {
        code: 0x92,
        name: "Black Level",
        description: "Controls dark-tone shadow detail floor.",
        category: VcpCategory::Picture,
        read_only: false,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0xCA,
        name: "OSD Menu Lock",
        description: "Enables or locks physical monitor OSD buttons.",
        category: VcpCategory::System,
        read_only: false,
        discrete_values: &[(0x01, "OSD Disabled / Locked"), (0x02, "OSD Enabled")],
    },
    VcpSpec {
        code: 0xCC,
        name: "OSD Language",
        description: "Selects hardware on-screen menu language.",
        category: VcpCategory::System,
        read_only: false,
        discrete_values: &[
            (0x01, "Chinese (Traditional)"),
            (0x02, "English"),
            (0x03, "French"),
            (0x04, "German"),
            (0x05, "Italian"),
            (0x06, "Japanese"),
            (0x07, "Korean"),
            (0x0D, "Chinese (Simplified)"),
        ],
    },
    VcpSpec {
        code: 0xD6,
        name: "Power Mode (DPMS)",
        description: "Controls monitor hardware power state (On, Standby, Suspend, Off).",
        category: VcpCategory::System,
        read_only: false,
        discrete_values: &[
            (0x01, "On"),
            (0x02, "Standby"),
            (0x03, "Suspend"),
            (0x04, "DPM Off"),
            (0x05, "Hard Off"),
        ],
    },
    VcpSpec {
        code: 0xDC,
        name: "Display Mode Preset",
        description: "Hardware picture mode (Standard, Movie, Reading, Gaming, User).",
        category: VcpCategory::Display,
        read_only: false,
        discrete_values: &[
            (0x00, "Standard"),
            (0x01, "Productivity"),
            (0x03, "Movie"),
            (0x04, "User"),
            (0x05, "Gaming"),
            (0x09, "Reading / Eye-Care"),
        ],
    },
    VcpSpec {
        code: 0xDF,
        name: "MCCS VCP Version",
        description: "Reports monitor VESA MCCS specification version.",
        category: VcpCategory::System,
        read_only: true,
        discrete_values: &[],
    },
    VcpSpec {
        code: 0xC0,
        name: "Panel Usage Time",
        description: "Reports cumulative panel active operating hours.",
        category: VcpCategory::System,
        read_only: true,
        discrete_values: &[],
    },
];

pub fn lookup_spec(code: u8) -> Option<&'static VcpSpec> {
    STANDARD_PROBE_CATALOG.iter().find(|s| s.code == code)
}

pub fn named_values_for(spec: &VcpSpec) -> Vec<VcpNamedValue> {
    spec.discrete_values
        .iter()
        .map(|&(code, label)| VcpNamedValue {
            code,
            hex_code: format!("0x{:02X}", code),
            label: label.to_string(),
        })
        .collect()
}
