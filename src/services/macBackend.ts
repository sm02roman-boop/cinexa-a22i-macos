import { invoke } from '@tauri-apps/api/core';
import type {
  AppMetadata,
  AppPreferences,
  AutoMainRule,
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
  ): Promise<MacDisplay[]> {
    if (isTauriMacRuntime()) {
      return invoke<MacDisplay[]>('set_display_brightness_warmth', {
        displayId,
        brightnessPercent,
        warmthPercent,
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
      return raw ? (JSON.parse(raw) as DisplayProfile[]) : [];
    } catch {
      return [];
    }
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
