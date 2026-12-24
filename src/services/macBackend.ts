import { invoke } from '@tauri-apps/api/core';
import type {
  AppMetadata,
  AppPreferences,
  AutoMainRule,
  CircadianSchedule,
  DdcProbeResult,
  DiagnosticSnapshot,
  DisplayProfile,
  ExternalPosition,
  HubEventLog,
  MacDisplay,
  ProfileApplyReport,
  VcpFeature,
  VcpWriteResponse,
} from '@/types/display';

const RULE_KEY = 'cinexa_studio.auto_main_rule.v1';
const PREFS_KEY = 'cinexa_studio.preferences.v1';
const PROFILES_KEY = 'cinexa_studio.profiles.v1';
const SCHEDULE_KEY = 'cinexa_studio.schedule.v1';

export const DEFAULT_SCHEDULE: CircadianSchedule = {
  enabled: false,
  dayHour: 7,
  dayProfileId: 'preset-studio-desk',
  nightHour: 20,
  nightProfileId: 'preset-midnight-darkroom',
  lastAppliedSlot: null,
};

export const DEFAULT_PROFILES: DisplayProfile[] = [
  {
    id: 'preset-studio-desk',
    name: 'Studio Desk · 100Hz',
    description: 'Balanced daytime calibration for everyday macOS productivity on CiNEXA A22i.',
    badge: 'Desk',
    targetWidth: 1920,
    targetHeight: 1080,
    targetRefreshHz: 100,
    preferHidpi: false,
    brightnessPercent: 85,
    warmthPercent: 10,
    volumePercent: 50,
    setAsMain: true,
    vcpSettings: [
      { code: 0x10, hexCode: '0x10', name: 'Brightness', value: 85 },
      { code: 0x12, hexCode: '0x12', name: 'Contrast', value: 52 },
      { code: 0x14, hexCode: '0x14', name: 'Color Preset', value: 0x05 },
      { code: 0x87, hexCode: '0x87', name: 'Sharpness', value: 2 },
      { code: 0x62, hexCode: '0x62', name: 'Volume', value: 50 },
    ],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-deep-coding',
    name: 'Deep Coding · Eye-Care',
    description: 'Crisp text sharpness with warm Low Blue Light tuning for long IDE sessions.',
    badge: 'Coding',
    targetWidth: 1920,
    targetHeight: 1080,
    targetRefreshHz: 100,
    preferHidpi: false,
    brightnessPercent: 68,
    warmthPercent: 32,
    volumePercent: 35,
    setAsMain: true,
    vcpSettings: [
      { code: 0x10, hexCode: '0x10', name: 'Brightness', value: 68 },
      { code: 0x12, hexCode: '0x12', name: 'Contrast', value: 50 },
      { code: 0x14, hexCode: '0x14', name: 'Color Preset', value: 0x04 },
      { code: 0x87, hexCode: '0x87', name: 'Sharpness', value: 3 },
      { code: 0x62, hexCode: '0x62', name: 'Volume', value: 35 },
    ],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-competitive-gaming',
    name: 'Competitive Gaming · 100Hz',
    description: 'High luminance, punchy contrast, native white point, and crisp edge clarity.',
    badge: 'Gaming',
    targetWidth: 1920,
    targetHeight: 1080,
    targetRefreshHz: 100,
    preferHidpi: false,
    brightnessPercent: 96,
    warmthPercent: 0,
    volumePercent: 75,
    setAsMain: true,
    vcpSettings: [
      { code: 0x10, hexCode: '0x10', name: 'Brightness', value: 96 },
      { code: 0x12, hexCode: '0x12', name: 'Contrast', value: 62 },
      { code: 0x14, hexCode: '0x14', name: 'Color Preset', value: 0x02 },
      { code: 0x87, hexCode: '0x87', name: 'Sharpness', value: 3 },
      { code: 0x62, hexCode: '0x62', name: 'Volume', value: 75 },
    ],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-cinema-media',
    name: 'Cinema & Media',
    description: 'Rich sRGB color accuracy, deeper contrast, and boosted 2W×2 speaker audio.',
    badge: 'Media',
    targetWidth: 1920,
    targetHeight: 1080,
    targetRefreshHz: 100,
    preferHidpi: false,
    brightnessPercent: 80,
    warmthPercent: 18,
    volumePercent: 85,
    setAsMain: true,
    vcpSettings: [
      { code: 0x10, hexCode: '0x10', name: 'Brightness', value: 80 },
      { code: 0x12, hexCode: '0x12', name: 'Contrast', value: 60 },
      { code: 0x14, hexCode: '0x14', name: 'Color Preset', value: 0x01 },
      { code: 0x87, hexCode: '0x87', name: 'Sharpness', value: 2 },
      { code: 0x62, hexCode: '0x62', name: 'Volume', value: 85 },
    ],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-reading-docs',
    name: 'Reading & Docs',
    description: 'Paper-like gentle luminance with warm Eye-Care spectrum to minimize eye strain.',
    badge: 'Reading',
    targetWidth: 1920,
    targetHeight: 1080,
    targetRefreshHz: 100,
    preferHidpi: false,
    brightnessPercent: 58,
    warmthPercent: 48,
    volumePercent: 25,
    setAsMain: true,
    vcpSettings: [
      { code: 0x10, hexCode: '0x10', name: 'Brightness', value: 58 },
      { code: 0x12, hexCode: '0x12', name: 'Contrast', value: 46 },
      { code: 0x14, hexCode: '0x14', name: 'Color Preset', value: 0x04 },
      { code: 0x87, hexCode: '0x87', name: 'Sharpness', value: 2 },
      { code: 0x62, hexCode: '0x62', name: 'Volume', value: 25 },
    ],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'preset-midnight-darkroom',
    name: 'Midnight Darkroom',
    description: 'Ultra-low glare dimming and strong amber warmth for late-night room use.',
    badge: 'Night',
    targetWidth: 1920,
    targetHeight: 1080,
    targetRefreshHz: 100,
    preferHidpi: false,
    brightnessPercent: 35,
    warmthPercent: 62,
    volumePercent: 20,
    setAsMain: true,
    vcpSettings: [
      { code: 0x10, hexCode: '0x10', name: 'Brightness', value: 35 },
      { code: 0x12, hexCode: '0x12', name: 'Contrast', value: 44 },
      { code: 0x14, hexCode: '0x14', name: 'Color Preset', value: 0x04 },
      { code: 0x87, hexCode: '0x87', name: 'Sharpness', value: 2 },
      { code: 0x62, hexCode: '0x62', name: 'Volume', value: 20 },
    ],
    updatedAt: new Date().toISOString(),
  },
];

export const DEFAULT_RULE: AutoMainRule = {
  enabled: true,
  matchMode: 'model_keywords',
  modelKeywords: 'WD215I09,CiNEXA,A22i,Walton',
  pinnedDisplayId: null,
  externalPosition: 'above',
  settleDelayMs: 1800,
  applyProfileOnConnect: null,
  autoUnmirrorOnConnect: true,
  configurationProtection: false,
  restoreBuiltinOnDisconnect: true,
};

export const DEFAULT_PREFS: AppPreferences = {
  launchAtLogin: false,
  keepInMenuBar: true,
  pollIntervalMs: 1200,
  preferHardwareDdc: true,
  smoothSoftwareDimming: true,
  eyeCareWarmthMax: 60,
};

export function isTauriMacRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

const previewLogs: HubEventLog[] = [];

function pushPreviewLog(kind: string, summary: string, success = false, detail: string | null = null) {
  previewLogs.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : `evt-${Date.now()}-${Math.random()}`,
    timestamp: new Date().toISOString(),
    kind,
    displayName: null,
    success,
    summary,
    detail,
  });
}

function buildStandaloneMeta(): AppMetadata {
  return {
    name: 'CiNEXA Studio',
    subtitle: 'macOS Display Control & USB-C Hub Auto-Main Utility',
    targetMonitor: 'Walton CiNEXA A22i (WD215I09)',
    version: __APP_VERSION__,
    releaseChannel: __APP_RELEASE_CHANNEL__,
    targetTriple: `web (${__APP_BUILD_MODE__})`,
    buildProfile: __APP_BUILD_MODE__,
    runtimePlatform: 'browser-preview',
    coreGraphicsActive: false,
    ddcEngine: 'Apple Silicon IOAVService I²C + CoreGraphics (Attach native macOS app)',
  };
}

export const macBackend = {
  async listDisplays(): Promise<MacDisplay[]> {
    if (isTauriMacRuntime()) {
      return invoke<MacDisplay[]>('list_displays');
    }
    if (previewLogs.length === 0) {
      pushPreviewLog(
        'startup',
        'Browser preview active — launch CiNEXA Studio.app on macOS for live CoreGraphics & I²C DDC/CI hardware control.',
        false,
        'Apple Silicon IOAVService DDC/CI + CoreGraphics DisplayConfig run natively inside the macOS .app bundle.',
      );
    }
    return [];
  },

  async promoteMainDisplay(displayId: number, position?: ExternalPosition): Promise<MacDisplay[]> {
    if (isTauriMacRuntime()) {
      return invoke<MacDisplay[]>('promote_main_display', { displayId, position });
    }
    throw new Error('Promoting Main Display requires the native macOS CoreGraphics runtime.');
  },

  async setMirroring(displayId: number, masterDisplayId: number | null): Promise<MacDisplay[]> {
    if (isTauriMacRuntime()) {
      return invoke<MacDisplay[]>('set_mirroring', { displayId, masterDisplayId });
    }
    throw new Error('Mirror Display switching requires the native macOS CoreGraphics runtime.');
  },

  async setDisplayResolution(
    displayId: number,
    width: number,
    height: number,
    refreshHz: number,
    preferHidpi: boolean,
  ): Promise<MacDisplay[]> {
    if (isTauriMacRuntime()) {
      return invoke<MacDisplay[]>('set_display_resolution', {
        displayId,
        width,
        height,
        refreshHz,
        preferHidpi,
      });
    }
    throw new Error('Display mode switching requires the native macOS CoreGraphics runtime.');
  },

  async setBrightnessAndWarmth(
    displayId: number,
    brightnessPercent: number,
    warmthPercent: number,
    gammaLut?: number,
    blackLevelLut?: number,
  ): Promise<MacDisplay[]> {
    if (isTauriMacRuntime()) {
      return invoke<MacDisplay[]>('set_display_brightness_warmth', {
        displayId,
        brightnessPercent,
        warmthPercent,
        gammaLut,
        blackLevelLut,
      });
    }
    throw new Error('Brightness & Eye-Care LUT control requires the native macOS runtime.');
  },

  async readVcpFeature(displayId: number, code: number): Promise<VcpFeature> {
    if (isTauriMacRuntime()) {
      return invoke<VcpFeature>('read_vcp_feature', { displayId, code });
    }
    throw new Error('Live hardware VCP read requires CiNEXA Studio.app on macOS.');
  },

  async writeVcpFeature(displayId: number, code: number, value: number): Promise<VcpWriteResponse> {
    if (isTauriMacRuntime()) {
      return invoke<VcpWriteResponse>('write_vcp_feature', { displayId, code, value });
    }
    const hex = `0x${code.toString(16).toUpperCase().padStart(2, '0')}`;
    const err = 'Hardware VCP write refused: no native macOS DDC/CI backend attached.';
    pushPreviewLog('vcp_write', `VCP ${hex} → ${value} blocked`, false, err);
    return {
      confirmed: false,
      displayId,
      code,
      hexCode: hex,
      requestedValue: value,
      confirmedValue: null,
      message: 'Native macOS hardware backend not attached.',
      error: err,
    };
  },

  async testDdcBus(displayId: number): Promise<DdcProbeResult> {
    if (isTauriMacRuntime()) {
      return invoke<DdcProbeResult>('test_ddc_bus', { displayId });
    }
    const summary = 'I²C DDC/CI bus probe requires CiNEXA Studio.app running natively on macOS.';
    pushPreviewLog('ddc_probe', summary, false, 'Browser preview mode');
    return {
      displayId,
      ddcResponsive: false,
      coreGraphicsOk: false,
      transport: 'Browser Preview (No Hardware Access)',
      latencyMs: 0,
      readableFeatures: 0,
      writableFeatures: 0,
      summary,
      error: 'Native macOS IOKit / IOAVService unavailable in browser preview.',
      testedAt: new Date().toISOString(),
    };
  },

  async resetAllColorTables(): Promise<MacDisplay[]> {
    if (isTauriMacRuntime()) {
      return invoke<MacDisplay[]>('reset_all_color_tables');
    }
    pushPreviewLog('gamma_reset', 'ColorSync LUT reset requested (requires macOS desktop app).', false);
    return [];
  },

  async getAutoMainRule(): Promise<AutoMainRule> {
    if (isTauriMacRuntime()) {
      return invoke<AutoMainRule>('get_auto_main_rule');
    }
    try {
      const raw = localStorage.getItem(RULE_KEY);
      return raw ? { ...DEFAULT_RULE, ...(JSON.parse(raw) as Partial<AutoMainRule>) } : { ...DEFAULT_RULE };
    } catch {
      return { ...DEFAULT_RULE };
    }
  },

  async updateAutoMainRule(rule: AutoMainRule): Promise<AutoMainRule> {
    if (isTauriMacRuntime()) {
      return invoke<AutoMainRule>('update_auto_main_rule', { rule });
    }
    localStorage.setItem(RULE_KEY, JSON.stringify(rule));
    pushPreviewLog(
      'auto_main_rule',
      rule.enabled ? 'Saved Auto Main Display rule (Enabled).' : 'Saved Auto Main Display rule (Paused).',
      true,
      `Settle ${rule.settleDelayMs}ms · Position: ${rule.externalPosition}`,
    );
    return rule;
  },

  async listProfiles(): Promise<DisplayProfile[]> {
    if (isTauriMacRuntime()) {
      return invoke<DisplayProfile[]>('list_profiles');
    }
    try {
      const raw = localStorage.getItem(PROFILES_KEY);
      if (!raw) return [...DEFAULT_PROFILES];
      const parsed = JSON.parse(raw) as DisplayProfile[];
      return parsed.length > 0 ? parsed : [...DEFAULT_PROFILES];
    } catch {
      return [...DEFAULT_PROFILES];
    }
  },

  async restoreDefaultProfiles(): Promise<DisplayProfile[]> {
    if (isTauriMacRuntime()) {
      return invoke<DisplayProfile[]>('restore_default_profiles');
    }
    const existing = await this.listProfiles();
    const merged = [...existing];
    for (const preset of DEFAULT_PROFILES) {
      if (!merged.some((p) => p.id === preset.id)) merged.push(preset);
    }
    localStorage.setItem(PROFILES_KEY, JSON.stringify(merged));
    return merged;
  },

  async saveProfile(profile: DisplayProfile): Promise<DisplayProfile> {
    if (isTauriMacRuntime()) {
      return invoke<DisplayProfile>('save_profile', { profile });
    }
    const saved: DisplayProfile = {
      ...profile,
      id: profile.id || (crypto.randomUUID ? crypto.randomUUID() : `prof-${Date.now()}`),
      updatedAt: new Date().toISOString(),
    };
    const existing = await this.listProfiles();
    const next = existing.some((p) => p.id === saved.id)
      ? existing.map((p) => (p.id === saved.id ? saved : p))
      : [...existing, saved];
    localStorage.setItem(PROFILES_KEY, JSON.stringify(next));
    return saved;
  },

  async deleteProfile(profileId: string): Promise<void> {
    if (isTauriMacRuntime()) {
      return invoke<void>('delete_profile', { profileId });
    }
    const next = (await this.listProfiles()).filter((p) => p.id !== profileId);
    localStorage.setItem(PROFILES_KEY, JSON.stringify(next));
  },

  async applyProfile(profileId: string, displayId: number): Promise<ProfileApplyReport> {
    if (isTauriMacRuntime()) {
      return invoke<ProfileApplyReport>('apply_profile', { profileId, displayId });
    }
    return {
      profileId,
      profileName: 'Profile',
      displayId,
      appliedCount: 0,
      skippedCount: 1,
      steps: [
        {
          label: 'Native macOS Runtime',
          applied: false,
          detail: 'Run CiNEXA Studio.app on macOS to apply live display & VCP settings.',
        },
      ],
      summary: 'Skipped: native macOS hardware backend not attached.',
    };
  },

  async getSchedule(): Promise<CircadianSchedule> {
    if (isTauriMacRuntime()) {
      return invoke<CircadianSchedule>('get_schedule');
    }
    try {
      const raw = localStorage.getItem(SCHEDULE_KEY);
      return raw
        ? { ...DEFAULT_SCHEDULE, ...(JSON.parse(raw) as Partial<CircadianSchedule>) }
        : { ...DEFAULT_SCHEDULE };
    } catch {
      return { ...DEFAULT_SCHEDULE };
    }
  },

  async updateSchedule(schedule: CircadianSchedule): Promise<CircadianSchedule> {
    if (isTauriMacRuntime()) {
      return invoke<CircadianSchedule>('update_schedule', { schedule });
    }
    localStorage.setItem(SCHEDULE_KEY, JSON.stringify(schedule));
    return schedule;
  },

  async getPreferences(): Promise<AppPreferences> {
    if (isTauriMacRuntime()) {
      return invoke<AppPreferences>('get_preferences');
    }
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      return raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<AppPreferences>) } : { ...DEFAULT_PREFS };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  },

  async updatePreferences(preferences: AppPreferences): Promise<AppPreferences> {
    if (isTauriMacRuntime()) {
      return invoke<AppPreferences>('update_preferences', { preferences });
    }
    localStorage.setItem(PREFS_KEY, JSON.stringify(preferences));
    return preferences;
  },

  async resetPreferences(): Promise<AppPreferences> {
    if (isTauriMacRuntime()) {
      return invoke<AppPreferences>('reset_preferences');
    }
    localStorage.setItem(PREFS_KEY, JSON.stringify(DEFAULT_PREFS));
    return { ...DEFAULT_PREFS };
  },

  async getEventLogs(): Promise<HubEventLog[]> {
    if (isTauriMacRuntime()) {
      return invoke<HubEventLog[]>('get_event_logs');
    }
    return [...previewLogs];
  },

  async clearEventLogs(): Promise<void> {
    if (isTauriMacRuntime()) {
      return invoke<void>('clear_event_logs');
    }
    previewLogs.length = 0;
  },

  async getAppMetadata(): Promise<AppMetadata> {
    if (isTauriMacRuntime()) {
      return invoke<AppMetadata>('get_app_metadata');
    }
    return buildStandaloneMeta();
  },

  async exportDiagnostics(): Promise<DiagnosticSnapshot> {
    if (isTauriMacRuntime()) {
      return invoke<DiagnosticSnapshot>('export_diagnostics');
    }
    return {
      generatedAt: new Date().toISOString(),
      metadata: buildStandaloneMeta(),
      autoMainRule: await this.getAutoMainRule(),
      preferences: await this.getPreferences(),
      displays: [],
      eventLogs: [...previewLogs],
    };
  },
};
