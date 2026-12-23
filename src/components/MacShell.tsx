import React from 'react';
import {
  Activity,
  Bookmark,
  Cpu,
  Info,
  Layers,
  MonitorCog,
  RefreshCw,
  Settings,
  Star,
  Sun,
  Usb,
  X,
} from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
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
    autoMainRule,
    saveAutoMainRule,
    promoteMain,
    loading,
    refreshDisplays,
    toast,
    dismissToast,
  } = useDisplays();

  const external = displays.find((d) => !d.isBuiltin) ?? null;

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#09090B] text-[#FAFAFA]">
      {/* Floating Top Titlebar + Centered Capsule Navigation Dock (Zero Left Sidebar!) */}
      <header
        data-tauri-drag-region
        className="z-30 flex h-[64px] shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] bg-[#09090B]/90 px-5 backdrop-blur-xl select-none"
      >
        {/* Left: Compact Brand Wordmark (cleared for macOS traffic lights) */}
        <div className="flex items-center gap-2.5 pl-14">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#F5A524]/40 bg-[#F5A524]/15 font-mono text-xs font-bold text-[#F5A524]">
            A22
          </div>
          <div className="hidden leading-tight xl:block">
            <div className="text-[13px] font-semibold tracking-tight text-[#FAFAFA]">
              CiNEXA Studio
            </div>
            <div className="font-mono text-[10px] text-[#8A8F98]">WD215I09 · macOS</div>
          </div>
        </div>

        {/* Center: Floating Segmented Capsule Dock */}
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
                className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-150 ${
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

        {/* Right: Quick Rescan */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void refreshDisplays()}
            title="Rescan macOS CoreGraphics displays"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#141519] px-3 text-xs font-medium text-[#FAFAFA] transition-colors hover:border-[#F5A524]/50 disabled:opacity-45"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#F5A524] ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Scan</span>
          </button>
        </div>
      </header>

      {/* Main Full-Bleed Studio Workspace */}
      <main className="min-w-0 flex-1 overflow-y-auto px-6 pt-6 pb-24">
        <div className="mx-auto max-w-[1080px]">{children}</div>
      </main>

      {/* Floating Bottom BetterDisplay-Style Quick HUD Capsule */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
        <div className="studio-capsule pointer-events-auto flex flex-wrap items-center gap-3 rounded-full px-4 py-2 text-xs">
          {/* Armed USB-C Hub Auto-Main Toggle */}
          <button
            type="button"
            onClick={() =>
              void saveAutoMainRule({ ...autoMainRule, enabled: !autoMainRule.enabled })
            }
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-medium transition-colors ${
              autoMainRule.enabled
                ? 'border-[#34D399]/35 bg-[#34D399]/12 text-[#34D399]'
                : 'border-white/10 bg-white/[0.04] text-[#8A8F98]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                autoMainRule.enabled ? 'bg-[#34D399]' : 'bg-[#8A8F98]'
              }`}
            />
            <span>USB-C Auto-Main: {autoMainRule.enabled ? 'ON' : 'OFF'}</span>
          </button>

          <span className="h-4 w-px bg-white/10" />

          {/* Active Display Telemetry Pill */}
          <div className="flex items-center gap-2 font-mono text-[11px] text-[#8A8F98]">
            <span className="font-sans font-medium text-[#FAFAFA]">
              {selectedDisplay?.name ?? 'CiNEXA A22i (Standby)'}
            </span>
            {selectedDisplay && (
              <>
                <span>·</span>
                <span className="text-[#F5A524]">
                  {selectedDisplay.logicalWidth}×{selectedDisplay.logicalHeight} @{' '}
                  {Math.round(selectedDisplay.refreshRateHz)}Hz
                </span>
              </>
            )}
          </div>

          {external && !external.isMain && (
            <>
              <span className="h-4 w-px bg-white/10" />
              <button
                type="button"
                onClick={() => void promoteMain(external.displayId)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A524] px-3 py-1 font-semibold text-[#09090B] transition-transform hover:scale-105"
              >
                <Star className="h-3 w-3 fill-[#09090B]" />
                <span>Promote Main</span>
              </button>
            </>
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
    </div>
  );
};
