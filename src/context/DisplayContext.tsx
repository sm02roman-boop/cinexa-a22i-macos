import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import {
  DEFAULT_PREFS,
  DEFAULT_RULE,
  DEFAULT_SCHEDULE,
  isTauriMacRuntime,
  macBackend,
} from '@/services/macBackend';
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
  MacNavId,
  ProfileApplyReport,
  VcpWriteResponse,
} from '@/types/display';

interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
}

interface DisplayContextValue {
  activeNav: MacNavId;
  setActiveNav: (id: MacNavId) => void;
  displays: MacDisplay[];
  selectedDisplayId: number | null;
  setSelectedDisplayId: (id: number) => void;
  selectedDisplay: MacDisplay | null;
  autoMainRule: AutoMainRule;
  schedule: CircadianSchedule;
  preferences: AppPreferences;
  profiles: DisplayProfile[];
  eventLogs: HubEventLog[];
  metadata: AppMetadata | null;
  lastDdcProbe: DdcProbeResult | null;
  busyVcp: Record<number, boolean>;
  previousVcpValues: Record<string, number>;
  loading: boolean;
  toast: ToastItem | null;
  dismissToast: () => void;
  refreshDisplays: () => Promise<void>;
  promoteMain: (displayId: number, position?: ExternalPosition) => Promise<void>;
  toggleMirroring: (displayId: number, masterDisplayId: number | null) => Promise<void>;
  changeMode: (
    displayId: number,
    width: number,
    height: number,
    refreshHz: number,
    preferHidpi: boolean,
  ) => Promise<void>;
  setBrightnessWarmth: (
    displayId: number,
    brightness: number,
    warmth: number,
    gammaLut?: number,
    blackLevelLut?: number,
  ) => Promise<void>;
  readVcp: (displayId: number, code: number) => Promise<void>;
  writeVcp: (displayId: number, code: number, value: number) => Promise<VcpWriteResponse | null>;
  revertVcp: (displayId: number, code: number) => Promise<void>;
  runDdcProbe: () => Promise<DdcProbeResult | null>;
  resetColorTables: () => Promise<void>;
  saveAutoMainRule: (rule: AutoMainRule) => Promise<void>;
  saveSchedule: (next: CircadianSchedule) => Promise<void>;
  saveProfile: (profile: DisplayProfile) => Promise<void>;
  restoreDefaultProfiles: () => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
  applyProfile: (profileId: string, displayId: number) => Promise<ProfileApplyReport | null>;
  savePreferences: (prefs: AppPreferences) => Promise<void>;
  resetPreferences: () => Promise<void>;
  clearLogs: () => Promise<void>;
  exportDiagnostics: () => Promise<DiagnosticSnapshot>;
}

const DisplayContext = createContext<DisplayContextValue | null>(null);

export const DisplayProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeNav, setActiveNav] = useState<MacNavId>('overview');
  const [displays, setDisplays] = useState<MacDisplay[]>([]);
  const [selectedDisplayId, setSelectedDisplayId] = useState<number | null>(null);
  const [autoMainRule, setAutoMainRule] = useState<AutoMainRule>(DEFAULT_RULE);
  const [schedule, setSchedule] = useState<CircadianSchedule>(DEFAULT_SCHEDULE);
  const [preferences, setPreferences] = useState<AppPreferences>(DEFAULT_PREFS);
  const [profiles, setProfiles] = useState<DisplayProfile[]>([]);
  const [eventLogs, setEventLogs] = useState<HubEventLog[]>([]);
  const [metadata, setMetadata] = useState<AppMetadata | null>(null);
  const [lastDdcProbe, setLastDdcProbe] = useState<DdcProbeResult | null>(null);
  const [busyVcp, setBusyVcp] = useState<Record<number, boolean>>({});
  const [previousVcpValues, setPreviousVcpValues] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastItem | null>(null);

  const notify = useCallback((tone: ToastItem['tone'], title: string, message: string) => {
    setToast({ id: `${Date.now()}`, tone, title, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const syncLogs = useCallback(async () => {
    const logs = await macBackend.getEventLogs();
    setEventLogs(logs);
  }, []);

  const hydrate = useCallback(async () => {
    setLoading(true);
    try {
      const [meta, rule, sched, prefs, profs, activeDisplays] = await Promise.all([
        macBackend.getAppMetadata(),
        macBackend.getAutoMainRule(),
        macBackend.getSchedule(),
        macBackend.getPreferences(),
        macBackend.listProfiles(),
        macBackend.listDisplays(),
      ]);
      setMetadata(meta);
      setAutoMainRule(rule);
      setSchedule(sched);
      setPreferences(prefs);
      setProfiles(profs);
      setDisplays(activeDisplays);
      setSelectedDisplayId((prev) => {
        if (prev && activeDisplays.some((d) => d.displayId === prev)) return prev;
        const ext = activeDisplays.find((d) => !d.isBuiltin);
        return ext?.displayId ?? activeDisplays[0]?.displayId ?? null;
      });
      await syncLogs();
    } catch (err) {
      notify('error', 'Initialization Failed', err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [notify, syncLogs]);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!isTauriMacRuntime()) return;
    let unlisten: (() => void) | undefined;
    void listen('displays-changed', () => {
      void macBackend.listDisplays().then((next) => {
        setDisplays(next);
        setSelectedDisplayId((prev) => {
          if (prev && next.some((d) => d.displayId === prev)) return prev;
          return next.find((d) => !d.isBuiltin)?.displayId ?? next[0]?.displayId ?? null;
        });
      });
      void syncLogs();
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, [syncLogs]);

  const refreshDisplays = useCallback(async () => {
    setLoading(true);
    try {
      const next = await macBackend.listDisplays();
      setDisplays(next);
      setSelectedDisplayId((prev) => {
        if (prev && next.some((d) => d.displayId === prev)) return prev;
        return next.find((d) => !d.isBuiltin)?.displayId ?? next[0]?.displayId ?? null;
      });
      await syncLogs();
      notify(
        next.length > 0 ? 'success' : 'warning',
        'Display Scan Complete',
        next.length > 0
          ? `Detected ${next.length} active macOS display${next.length === 1 ? '' : 's'}.`
          : 'No active CoreGraphics display handle attached in browser preview.',
      );
    } finally {
      setLoading(false);
    }
  }, [notify, syncLogs]);

  const promoteMain = useCallback(
    async (displayId: number, position?: ExternalPosition) => {
      try {
        const next = await macBackend.promoteMainDisplay(displayId, position);
        setDisplays(next);
        await syncLogs();
        const target = next.find((d) => d.displayId === displayId);
        notify('success', 'Main Display Updated', `${target?.name ?? 'Display'} is now macOS Main.`);
      } catch (err) {
        await syncLogs();
        notify('error', 'Main Display Error', err instanceof Error ? err.message : String(err));
      }
    },
    [notify, syncLogs],
  );

  const toggleMirroring = useCallback(
    async (displayId: number, masterDisplayId: number | null) => {
      try {
        const next = await macBackend.setMirroring(displayId, masterDisplayId);
        setDisplays(next);
        await syncLogs();
        notify(
          'success',
          masterDisplayId ? 'Mirror Display Enabled' : 'Extended Desktop Enabled',
          masterDisplayId
            ? 'Display is now mirrored.'
            : 'Display switched to independent Extended mode.',
        );
      } catch (err) {
        await syncLogs();
        notify('error', 'Mirror Switch Failed', err instanceof Error ? err.message : String(err));
      }
    },
    [notify, syncLogs],
  );

  const changeMode = useCallback(
    async (
      displayId: number,
      width: number,
      height: number,
      refreshHz: number,
      preferHidpi: boolean,
    ) => {
      try {
        const next = await macBackend.setDisplayResolution(
          displayId,
          width,
          height,
          refreshHz,
          preferHidpi,
        );
        setDisplays(next);
        await syncLogs();
        notify(
          'success',
          'Display Mode Applied',
          `Switched to ${width} × ${height} @ ${refreshHz}Hz${preferHidpi ? ' (HiDPI)' : ''}.`,
        );
      } catch (err) {
        await syncLogs();
        notify('error', 'Mode Switch Failed', err instanceof Error ? err.message : String(err));
      }
    },
    [notify, syncLogs],
  );

  const setBrightnessWarmth = useCallback(
    async (
      displayId: number,
      brightness: number,
      warmth: number,
      gammaLut?: number,
      blackLevelLut?: number,
    ) => {
      try {
        const next = await macBackend.setBrightnessAndWarmth(
          displayId,
          brightness,
          warmth,
          gammaLut,
          blackLevelLut,
        );
        setDisplays(next);
      } catch (err) {
        notify('error', 'Optics Update Failed', err instanceof Error ? err.message : String(err));
      }
    },
    [notify],
  );

  const readVcp = useCallback(
    async (displayId: number, code: number) => {
      setBusyVcp((prev) => ({ ...prev, [code]: true }));
      try {
        const updated = await macBackend.readVcpFeature(displayId, code);
        setDisplays((prev) =>
          prev.map((d) =>
            d.displayId === displayId
              ? {
                  ...d,
                  vcpFeatures: d.vcpFeatures.map((f) => (f.code === code ? updated : f)),
                }
              : d,
          ),
        );
        await syncLogs();
      } catch (err) {
        await syncLogs();
        notify('error', 'Hardware Read Failed', err instanceof Error ? err.message : String(err));
      } finally {
        setBusyVcp((prev) => ({ ...prev, [code]: false }));
      }
    },
    [notify, syncLogs],
  );

  const writeVcp = useCallback(
    async (displayId: number, code: number, value: number): Promise<VcpWriteResponse | null> => {
      const key = `${displayId}:${code}`;
      const existingVal = displays
        .find((d) => d.displayId === displayId)
        ?.vcpFeatures.find((f) => f.code === code)?.currentValue;

      setBusyVcp((prev) => ({ ...prev, [code]: true }));
      try {
        const resp = await macBackend.writeVcpFeature(displayId, code, value);
        await syncLogs();
        if (resp.confirmed) {
          if (existingVal !== null && existingVal !== undefined && existingVal !== value) {
            setPreviousVcpValues((prev) => ({ ...prev, [key]: existingVal }));
          }
          setDisplays((prev) =>
            prev.map((d) =>
              d.displayId === displayId
                ? {
                    ...d,
                    vcpFeatures: d.vcpFeatures.map((f) =>
                      f.code === code
                        ? { ...f, currentValue: resp.confirmedValue ?? value, lastError: null }
                        : f,
                    ),
                  }
                : d,
            ),
          );
          notify('success', `VCP ${resp.hexCode} Confirmed`, `Hardware value set to ${resp.confirmedValue ?? value}.`);
        } else {
          notify('error', `VCP ${resp.hexCode} Rejected`, resp.error ?? resp.message);
        }
        return resp;
      } catch (err) {
        await syncLogs();
        notify('error', 'Hardware Write Error', err instanceof Error ? err.message : String(err));
        return null;
      } finally {
        setBusyVcp((prev) => ({ ...prev, [code]: false }));
      }
    },
    [displays, notify, syncLogs],
  );

  const revertVcp = useCallback(
    async (displayId: number, code: number) => {
      const prev = previousVcpValues[`${displayId}:${code}`];
      if (prev === undefined) return;
      await writeVcp(displayId, code, prev);
    },
    [previousVcpValues, writeVcp],
  );

  const runDdcProbe = useCallback(async () => {
    const targetId = selectedDisplayId ?? displays[0]?.displayId ?? 0;
    const res = await macBackend.testDdcBus(targetId);
    setLastDdcProbe(res);
    await syncLogs();
    notify(res.ddcResponsive ? 'success' : 'warning', 'DDC/CI Bus Probe', res.summary);
    return res;
  }, [displays, selectedDisplayId, notify, syncLogs]);

  const resetColorTables = useCallback(async () => {
    const next = await macBackend.resetAllColorTables();
    if (next.length > 0) setDisplays(next);
    await syncLogs();
    notify('info', 'ColorSync Restored', 'Reset macOS gamma LUT tables to native defaults.');
  }, [notify, syncLogs]);

  const saveAutoMainRule = useCallback(
    async (rule: AutoMainRule) => {
      const saved = await macBackend.updateAutoMainRule(rule);
      setAutoMainRule(saved);
      await syncLogs();
      notify('success', 'Auto-Main Rule Saved', 'USB-C Hub automation updated.');
    },
    [notify, syncLogs],
  );

  const saveSchedule = useCallback(
    async (next: CircadianSchedule) => {
      const saved = await macBackend.updateSchedule(next);
      setSchedule(saved);
      await syncLogs();
      notify(
        'success',
        'Schedule Saved',
        saved.enabled
          ? `Day ${String(saved.dayHour).padStart(2, '0')}:00 · Night ${String(saved.nightHour).padStart(2, '0')}:00 active.`
          : 'Day/Night auto-schedule paused.',
      );
    },
    [notify, syncLogs],
  );

  const saveProfile = useCallback(
    async (profile: DisplayProfile) => {
      const saved = await macBackend.saveProfile(profile);
      setProfiles((prev) =>
        prev.some((p) => p.id === saved.id)
          ? prev.map((p) => (p.id === saved.id ? saved : p))
          : [...prev, saved],
      );
      notify('success', 'Profile Saved', `Saved "${saved.name}".`);
    },
    [notify],
  );

  const restoreDefaultProfiles = useCallback(async () => {
    const next = await macBackend.restoreDefaultProfiles();
    setProfiles(next);
    notify('success', 'Presets Restored', 'Loaded built-in Walton CiNEXA A22i profile presets.');
  }, [notify]);

  const deleteProfile = useCallback(
    async (id: string) => {
      await macBackend.deleteProfile(id);
      setProfiles((prev) => prev.filter((p) => p.id !== id));
      notify('info', 'Profile Removed', 'Deleted display profile.');
    },
    [notify],
  );

  const applyProfile = useCallback(
    async (profileId: string, displayId: number): Promise<ProfileApplyReport | null> => {
      const report = await macBackend.applyProfile(profileId, displayId);
      const next = await macBackend.listDisplays();
      if (next.length > 0) setDisplays(next);
      await syncLogs();
      notify(report.appliedCount > 0 ? 'success' : 'warning', `Profile "${report.profileName}"`, report.summary);
      return report;
    },
    [notify, syncLogs],
  );

  const savePreferences = useCallback(
    async (prefs: AppPreferences) => {
      const saved = await macBackend.updatePreferences(prefs);
      setPreferences(saved);
      notify('info', 'Preferences Saved', 'macOS application preferences updated.');
    },
    [notify],
  );

  const resetPreferences = useCallback(async () => {
    const defaults = await macBackend.resetPreferences();
    setPreferences(defaults);
    notify('info', 'Preferences Reset', 'Restored CiNEXA Studio local preferences to defaults.');
  }, [notify]);

  const clearLogs = useCallback(async () => {
    await macBackend.clearEventLogs();
    setEventLogs([]);
  }, []);

  const exportDiagnostics = useCallback(async () => macBackend.exportDiagnostics(), []);

  const selectedDisplay = useMemo(() => {
    if (selectedDisplayId === null) return displays[0] ?? null;
    return displays.find((d) => d.displayId === selectedDisplayId) ?? displays[0] ?? null;
  }, [displays, selectedDisplayId]);

  return (
    <DisplayContext.Provider
      value={{
        activeNav,
        setActiveNav,
        displays,
        selectedDisplayId,
        setSelectedDisplayId,
        selectedDisplay,
        autoMainRule,
        schedule,
        preferences,
        profiles,
        eventLogs,
        metadata,
        lastDdcProbe,
        busyVcp,
        previousVcpValues,
        loading,
        toast,
        dismissToast: () => setToast(null),
        refreshDisplays,
        promoteMain,
        toggleMirroring,
        changeMode,
        setBrightnessWarmth,
        readVcp,
        writeVcp,
        revertVcp,
        runDdcProbe,
        resetColorTables,
        saveAutoMainRule,
        saveSchedule,
        saveProfile,
        restoreDefaultProfiles,
        deleteProfile,
        applyProfile,
        savePreferences,
        resetPreferences,
        clearLogs,
        exportDiagnostics,
      }}
    >
      {children}
    </DisplayContext.Provider>
  );
};

export function useDisplays(): DisplayContextValue {
  const ctx = useContext(DisplayContext);
  if (!ctx) throw new Error('useDisplays must be used inside DisplayProvider');
  return ctx;
}
