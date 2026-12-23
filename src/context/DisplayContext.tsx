import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { DEFAULT_PREFS, DEFAULT_RULE, isTauriMacRuntime, macBackend } from '@/services/macBackend';
import type {
  AppMetadata,
  AppPreferences,
  AutoMainRule,
  DiagnosticSnapshot,
  DisplayProfile,
  ExternalPosition,
  HubEventLog,
  MacDisplay,
  MacNavId,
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
  preferences: AppPreferences;
  profiles: DisplayProfile[];
  eventLogs: HubEventLog[];
  metadata: AppMetadata | null;
  loading: boolean;
  toast: ToastItem | null;
  dismissToast: () => void;
  refreshDisplays: () => Promise<void>;
  promoteMain: (displayId: number, position?: ExternalPosition) => Promise<void>;
  changeMode: (
    displayId: number,
    width: number,
    height: number,
    refreshHz: number,
    preferHidpi: boolean,
  ) => Promise<void>;
  setBrightnessWarmth: (displayId: number, brightness: number, warmth: number) => Promise<void>;
  resetColorTables: () => Promise<void>;
  saveAutoMainRule: (rule: AutoMainRule) => Promise<void>;
  saveProfile: (profile: DisplayProfile) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
  applyProfile: (profileId: string, displayId: number) => Promise<void>;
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
  const [preferences, setPreferences] = useState<AppPreferences>(DEFAULT_PREFS);
  const [profiles, setProfiles] = useState<DisplayProfile[]>([]);
  const [eventLogs, setEventLogs] = useState<HubEventLog[]>([]);
  const [metadata, setMetadata] = useState<AppMetadata | null>(null);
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
      const [meta, rule, prefs, profs, activeDisplays] = await Promise.all([
        macBackend.getAppMetadata(),
        macBackend.getAutoMainRule(),
        macBackend.getPreferences(),
        macBackend.listProfiles(),
        macBackend.listDisplays(),
      ]);
      setMetadata(meta);
      setAutoMainRule(rule);
      setPreferences(prefs);
      setProfiles(profs);
      setDisplays(activeDisplays);
      setSelectedDisplayId((prev) => {
        if (prev && activeDisplays.some((d) => d.displayId === prev)) return prev;
        // Prefer external display (CiNEXA A22i) first when present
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

  // Listen to native USB Hub hot-plug events emitted from Rust watcher thread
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
          : 'No active CoreGraphics display handle attached in this runtime.',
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
        notify(
          'success',
          'Main Display Updated',
          `${target?.name ?? 'Display'} is now your macOS Main Display (Menu Bar & Dock moved).`,
        );
      } catch (err) {
        await syncLogs();
        notify('error', 'Main Display Error', err instanceof Error ? err.message : String(err));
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
          `Switched to ${width} × ${height} @ ${refreshHz} Hz${preferHidpi ? ' (HiDPI)' : ''}.`,
        );
      } catch (err) {
        await syncLogs();
        notify('error', 'Mode Switch Failed', err instanceof Error ? err.message : String(err));
      }
    },
    [notify, syncLogs],
  );

  const setBrightnessWarmth = useCallback(
    async (displayId: number, brightness: number, warmth: number) => {
      try {
        const next = await macBackend.setBrightnessAndWarmth(displayId, brightness, warmth);
        setDisplays(next);
      } catch (err) {
        notify('error', 'LUT Update Failed', err instanceof Error ? err.message : String(err));
      }
    },
    [notify],
  );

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
      notify('success', 'Auto Main Rule Saved', 'USB Hub display watcher updated.');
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

  const deleteProfile = useCallback(
    async (id: string) => {
      await macBackend.deleteProfile(id);
      setProfiles((prev) => prev.filter((p) => p.id !== id));
      notify('info', 'Profile Removed', 'Deleted display profile.');
    },
    [notify],
  );

  const applyProfile = useCallback(
    async (profileId: string, displayId: number) => {
      try {
        const next = await macBackend.applyProfile(profileId, displayId);
        setDisplays(next);
        await syncLogs();
        notify('success', 'Profile Applied', 'Display settings updated.');
      } catch (err) {
        notify('error', 'Apply Failed', err instanceof Error ? err.message : String(err));
      }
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
        preferences,
        profiles,
        eventLogs,
        metadata,
        loading,
        toast,
        dismissToast: () => setToast(null),
        refreshDisplays,
        promoteMain,
        changeMode,
        setBrightnessWarmth,
        resetColorTables,
        saveAutoMainRule,
        saveProfile,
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
