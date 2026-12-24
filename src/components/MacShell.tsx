import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bookmark,
  Command,
  Cpu,
  Info,
  Layers,
  Minus,
  MonitorCog,
  Plus,
  RefreshCw,
  Settings,
  Star,
  Sun,
  Usb,
  X,
} from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import { CommandPalette } from '@/components/CommandPalette';
import type { MacNavId } from '@/types/display';

const DOCK_TABS: Array<{
  id: MacNavId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Stage', icon: Layers },
  { id: 'hardware-osd', label: 'Hardware OSD', icon: Cpu },
  { id: 'auto-main', label: 'Hub Auto-Main', icon: Usb },
  { id: 'image-eyecare', label: 'Optics', icon: Sun },
  { id: 'display-modes', label: 'Modes', icon: MonitorCog },
  { id: 'profiles', label: 'Profiles', icon: Bookmark },
  { id: 'diagnostics', label: 'Telemetry', icon: Activity },
  { id: 'settings', label: 'Prefs', icon: Settings },
  { id: 'about', label: 'About', icon: Info },
];

export const MacShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeNav,
    setActiveNav,
    displays,
    selectedDisplay,
    profiles,
    autoMainRule,
    saveAutoMainRule,
    promoteMain,
    toggleMirroring,
    setBrightnessWarmth,
    applyProfile,
    resetColorTables,
    loading,
    refreshDisplays,
    toast,
    dismissToast,
  } = useDisplays();

  const [paletteOpen, setPaletteOpen] = useState(false);

  const external = displays.find((d) => !d.isBuiltin) ?? null;
  const activeTarget = external ?? selectedDisplay;

  // Global macOS Power-User Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (meta && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        void refreshDisplays();
        return;
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === 'm' && external) {
        e.preventDefault();
        void promoteMain(external.displayId);
        return;
      }
      if (meta && e.shiftKey && e.key === '0') {
        e.preventDefault();
        void resetColorTables();
        return;
      }
      if (meta && !e.shiftKey && e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (DOCK_TABS[idx]) {
          e.preventDefault();
          setActiveNav(DOCK_TABS[idx].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [external, promoteMain, refreshDisplays, resetColorTables, setActiveNav]);

  const nudgeBrightness = (delta: number) => {
    if (!activeTarget) return;
    const next = Math.min(100, Math.max(15, activeTarget.brightnessPercent + delta));
    void setBrightnessWarmth(
      activeTarget.displayId,
      next,
      activeTarget.warmthPercent,
      activeTarget.gammaLut,
      activeTarget.blackLevelLut,
    );
  };

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#09090B] text-[#FAFAFA]">
      {/* Floating Top Titlebar + Centered Capsule Navigation Dock */}
      <header
        data-tauri-drag-region
        className="z-30 flex h-[64px] shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] bg-[#09090B]/90 px-5 backdrop-blur-xl select-none"
      >
        <div className="flex items-center gap-2.5 pl-14">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#F5A524]/40 bg-[#F5A524]/15 font-mono text-xs font-bold text-[#F5A524]">
            A22
          </div>
          <div className="hidden leading-tight 2xl:block">
            <div className="text-[13px] font-semibold tracking-tight text-[#FAFAFA]">
              CiNEXA Studio
            </div>
            <div className="font-mono text-[10px] text-[#8A8F98]">WD215I09 · macOS</div>
          </div>
        </div>

        {/* Center Segmented Capsule Dock */}
        <nav
          aria-label="Studio Dock"
          className="studio-capsule flex items-center gap-0.5 overflow-x-auto rounded-full p-1"
        >
          {DOCK_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeNav === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveNav(tab.id)}
                className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition-all duration-150 ${
                  active
                    ? 'bg-[#FAFAFA] text-[#09090B] font-semibold shadow-sm'
                    : 'text-[#8A8F98] hover:text-[#FAFAFA]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
                {tab.id === 'auto-main' && autoMainRule.enabled && !active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Quick ⌘K Launcher + Rescan */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            title="Open Quick Command Palette (⌘K)"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#141519] px-2.5 text-xs text-[#8A8F98] transition-colors hover:border-[#F5A524]/50 hover:text-white"
          >
            <Command className="h-3 w-3 text-[#F5A524]" />
            <span className="font-mono text-[11px]">K</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void refreshDisplays()}
            title="Rescan macOS displays & DDC/CI (⌘R)"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#141519] px-3 text-xs font-medium text-[#FAFAFA] transition-colors hover:border-[#F5A524]/50 disabled:opacity-45"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#F5A524] ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Scan</span>
          </button>
        </div>
      </header>

      {/* Full-Bleed Studio Workspace with generous bottom clearance for floating HUD */}
      <main className="min-w-0 flex-1 overflow-y-auto px-6 pt-6 pb-28">
        <div className="mx-auto max-w-[1080px]">{children}</div>
      </main>

      {/* Interactive Floating Bottom Studio HUD */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
        <div className="studio-capsule pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-full px-3.5 py-2 text-xs">
          {/* Armed USB-C Hub Auto-Main Toggle */}
          <button
            type="button"
            onClick={() =>
              void saveAutoMainRule({ ...autoMainRule, enabled: !autoMainRule.enabled })
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              autoMainRule.enabled
                ? 'border-[#34D399]/35 bg-[#34D399]/12 text-[#34D399]'
                : 'border-white/10 bg-white/[0.04] text-[#8A8F98]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                autoMainRule.enabled ? 'bg-[#34D399]' : 'bg-[#8A8F98]'
              }`}
            />
            <span>Hub Auto-Main: {autoMainRule.enabled ? 'ON' : 'OFF'}</span>
          </button>

          {/* Inline Live Brightness Quick Stepper */}
          {activeTarget && (
            <>
              <span className="h-4 w-px bg-white/10" />
              <div className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-[#0B0C0F] px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => nudgeBrightness(-10)}
                  aria-label="Brightness down"
                  className="rounded-full p-1 text-[#8A8F98] hover:text-white"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="flex items-center gap-1 px-1 font-mono text-[11px] font-semibold text-[#F5A524]">
                  <Sun className="h-3 w-3" />
                  {activeTarget.brightnessPercent}%
                </span>
                <button
                  type="button"
                  onClick={() => nudgeBrightness(10)}
                  aria-label="Brightness up"
                  className="rounded-full p-1 text-[#8A8F98] hover:text-white"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </>
          )}

          {/* Quick 1-Click Profile Switcher */}
          {activeTarget && profiles.length > 0 && (
            <>
              <span className="h-4 w-px bg-white/10" />
              <select
                aria-label="Quick Apply Profile"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    void applyProfile(e.target.value, activeTarget.displayId);
                    e.target.value = '';
                  }
                }}
                className="h-7 rounded-full border border-white/[0.08] bg-[#0B0C0F] pl-2.5 pr-7 text-[11px] font-medium text-[#FAFAFA] outline-none focus:border-[#F5A524]"
              >
                <option value="">Quick Profile…</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </>
          )}

          {external?.isMirroring && (
            <button
              type="button"
              onClick={() => void toggleMirroring(external.displayId, null)}
              className="rounded-full border border-[#34D399]/35 bg-[#34D399]/15 px-2.5 py-1 text-[11px] font-semibold text-[#34D399] hover:bg-[#34D399]/25"
            >
              Un-Mirror
            </button>
          )}

          {external && !external.isMain && (
            <button
              type="button"
              onClick={() => void promoteMain(external.displayId)}
              className="inline-flex items-center gap-1 rounded-full bg-[#F5A524] px-3 py-1 text-[11px] font-bold text-[#09090B] transition-transform hover:scale-105"
            >
              <Star className="h-3 w-3 fill-[#09090B]" />
              <span>Make Main</span>
            </button>
          )}
        </div>
      </div>

      {/* Floating Toast */}
      {toast && (
        <div className="studio-capsule fixed bottom-20 right-5 z-50 flex max-w-sm items-start gap-3 rounded-2xl px-4 py-3">
          <span
            className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
              toast.tone === 'success'
                ? 'bg-[#34D399]'
                : toast.tone === 'error'
                  ? 'bg-[#FF453A]'
                  : toast.tone === 'warning'
                    ? 'bg-[#F5A524]'
                    : 'bg-[#FAFAFA]'
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#FAFAFA]">{toast.title}</div>
            <div className="mt-0.5 text-xs text-[#8A8F98]">{toast.message}</div>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            className="rounded-md p-0.5 text-[#8A8F98] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
};
