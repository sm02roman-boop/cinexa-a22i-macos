export type MacNavId =
  | 'overview'
  | 'auto-main'
  | 'display-modes'
  | 'image-eyecare'
  | 'profiles'
  | 'diagnostics'
  | 'settings'
  | 'about';

export type ExternalPosition = 'above' | 'left' | 'right' | 'below';
export type AutoMainMatchMode = 'model_keywords' | 'any_external' | 'pinned_display';
export type BrightnessControlMode = 'hardware_ddc' | 'software_gamma' | 'unavailable';

export interface DisplayModeItem {
  id: string;
  width: number;
  height: number;
  pixelWidth: number;
  pixelHeight: number;
  refreshRateHz: number;
  isHidpi: boolean;
  scaleFactor: number;
  isCurrent: boolean;
}

export interface MacDisplay {
  displayId: number;
  name: string;
  modelHint: string | null;
  vendorId: string;
  modelId: string;
  serialNumber: string;
  isMain: boolean;
  isBuiltin: boolean;
  isOnline: boolean;
  isMirroring: boolean;
  connectionType: string | null;
  connectedViaHub: boolean;
  boundsX: number;
  boundsY: number;
  logicalWidth: number;
  logicalHeight: number;
  pixelWidth: number;
  pixelHeight: number;
  scaleFactor: number;
  isHidpi: boolean;
  refreshRateHz: number;
  physicalWidthMm: number;
  physicalHeightMm: number;
  diagonalInches: number;
  ddcSupported: boolean;
  brightnessMode: BrightnessControlMode;
  brightnessPercent: number;
  contrastPercent: number | null;
  warmthPercent: number;
  volumePercent: number | null;
  muted: boolean | null;
  availableModes: DisplayModeItem[];
}

export interface AutoMainRule {
  enabled: boolean;
  matchMode: AutoMainMatchMode;
  modelKeywords: string;
  pinnedDisplayId: number | null;
  externalPosition: ExternalPosition;
  settleDelayMs: number;
  applyProfileOnConnect: string | null;
  restoreBuiltinOnDisconnect: boolean;
}

export interface DisplayProfile {
  id: string;
  name: string;
  description: string;
  badge: string;
  targetWidth: number | null;
  targetHeight: number | null;
  targetRefreshHz: number | null;
  preferHidpi: boolean;
  brightnessPercent: number;
  warmthPercent: number;
  volumePercent: number | null;
  setAsMain: boolean;
  updatedAt: string;
}

export interface HubEventLog {
  id: string;
  timestamp: string;
  kind: string;
  displayName: string | null;
  success: boolean;
  summary: string;
  detail: string | null;
}

export interface AppPreferences {
  launchAtLogin: boolean;
  keepInMenuBar: boolean;
  pollIntervalMs: number;
  preferHardwareDdc: boolean;
  smoothSoftwareDimming: boolean;
  eyeCareWarmthMax: number;
}

export interface AppMetadata {
  name: string;
  subtitle: string;
  targetMonitor: string;
  version: string;
  releaseChannel: string;
  targetTriple: string;
  buildProfile: string;
  runtimePlatform: string;
  coreGraphicsActive: boolean;
  ddcEngine: string;
}

export interface DiagnosticSnapshot {
  generatedAt: string;
  metadata: AppMetadata;
  autoMainRule: AutoMainRule;
  preferences: AppPreferences;
  displays: MacDisplay[];
  eventLogs: HubEventLog[];
}
