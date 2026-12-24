export type MacNavId =
  | 'overview'
  | 'hardware-osd'
  | 'auto-main'
  | 'image-eyecare'
  | 'display-modes'
  | 'profiles'
  | 'diagnostics'
  | 'settings'
  | 'about';

export type ExternalPosition = 'above' | 'left' | 'right' | 'below';
export type AutoMainMatchMode = 'model_keywords' | 'any_external' | 'pinned_display';
export type BrightnessControlMode = 'hardware_ddc' | 'software_gamma' | 'unavailable';
export type VcpCategory = 'picture' | 'color' | 'input' | 'audio' | 'display' | 'system' | 'vendor';
export type AccessStatus = 'supported' | 'unsupported' | 'unverified' | 'error';
export type ValidationStatus = 'verified' | 'read_only' | 'restricted_vendor' | 'unverified';

export interface VcpNamedValue {
  code: number;
  hexCode: string;
  label: string;
}

export interface VcpFeature {
  code: number;
  hexCode: string;
  name: string;
  description: string;
  category: VcpCategory;
  currentValue: number | null;
  minValue: number | null;
  maxValue: number | null;
  readStatus: AccessStatus;
  writeStatus: AccessStatus;
  vendorSpecific: boolean;
  supportedValues: VcpNamedValue[];
  validationStatus: ValidationStatus;
  lastHardwareResponse: string | null;
  lastError: string | null;
}

export interface VcpWriteResponse {
  confirmed: boolean;
  displayId: number;
  code: number;
  hexCode: string;
  requestedValue: number;
  confirmedValue: number | null;
  message: string;
  error: string | null;
}

export interface DdcProbeResult {
  displayId: number;
  ddcResponsive: boolean;
  coreGraphicsOk: boolean;
  transport: string;
  latencyMs: number;
  readableFeatures: number;
  writableFeatures: number;
  summary: string;
  error: string | null;
  testedAt: string;
}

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
  rotationDegrees: number;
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
  ddcTransport: string;
  brightnessMode: BrightnessControlMode;
  brightnessPercent: number;
  contrastPercent: number | null;
  warmthPercent: number;
  gammaLut: number;
  blackLevelLut: number;
  volumePercent: number | null;
  muted: boolean | null;
  availableModes: DisplayModeItem[];
  vcpFeatures: VcpFeature[];
}

export interface AutoMainRule {
  enabled: boolean;
  matchMode: AutoMainMatchMode;
  modelKeywords: string;
  pinnedDisplayId: number | null;
  externalPosition: ExternalPosition;
  settleDelayMs: number;
  applyProfileOnConnect: string | null;
  autoUnmirrorOnConnect: boolean;
  configurationProtection: boolean;
  restoreBuiltinOnDisconnect: boolean;
}

export interface ProfileVcpEntry {
  code: number;
  hexCode: string;
  name: string;
  value: number;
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
  vcpSettings: ProfileVcpEntry[];
  updatedAt: string;
}

export interface ProfileApplyStep {
  label: string;
  applied: boolean;
  detail: string;
}

export interface ProfileApplyReport {
  profileId: string;
  profileName: string;
  displayId: number;
  appliedCount: number;
  skippedCount: number;
  steps: ProfileApplyStep[];
  summary: string;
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

export interface CircadianSchedule {
  enabled: boolean;
  dayHour: number;
  dayProfileId: string;
  nightHour: number;
  nightProfileId: string;
  lastAppliedSlot: string | null;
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
