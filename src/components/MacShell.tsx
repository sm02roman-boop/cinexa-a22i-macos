import React from 'react';
import {
  Activity,
  Bookmark,
  Info,
  LayoutGrid,
  MonitorCog,
  RefreshCw,
  Settings,
  SunMedium,
  Usb,
  X,
} from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import type { MacNavId } from '@/types/display';

const NAV_ITEMS: Array<{
  id: MacNavId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'auto-main', label: 'USB Hub Auto-Main', icon: Usb },
  { id: 'display-modes', label: 'Resolution & HiDPI', icon: MonitorCog },
  { id: 'image-eyecare', label: 'Image & Eye-Care', icon: SunMedium },
  { id: 'profiles', label: 'Profiles', icon: Bookmark },
  { id: 'diagnostics', label: 'Diagnostics', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'about', label: 'About', icon: Info },
];

export const MacShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeNav,
    setActiveNav,
    displays,
    selectedDisplay,
    setSelectedDisplayId,
    autoMainRule,
    loading,
    refreshDisplays,
    toast,
    dismissToast,
  } = useDisplays();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0C0E13] text-[#F5F7FA]">
      {/* Translucent-feel macOS Sidebar */}
      <aside className="flex w-[248px] shrink-0 flex-col border-r border-white/[0.07] bg-[#11141B]/95 select-none">
        {/* macOS Traffic Lights drag zone */}
        <div
          data-tauri-drag-region
          className="flex h-[52px] items-center justify-between px-4 pt-2"
        >
          <div className="flex items-center gap-2.5 pl-14">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-[#0A84FF] to-[#BF5AF2] text-[11px] font-bold text-white shadow-sm">
              C
            </div>
            <div className="leading-tight">
              <div className="text-[13px] font-semibold tracking-tight text-[#F5F7FA]">
                CiNEXA Studio
              </div>
              <div className="text-[10px] text-[#8E98AA]">A22i · WD215I09</div>
            </div>
          </div>
        </div>

        {/* Navigation Pills */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium transition-all duration-150 ${
                  active
                    ? 'bg-[#0A84FF] text-white shadow-[0_4px_14px_rgba(10,132,255,0.35)]'
                    : 'text-[#9BA4B5] hover:bg-white/[0.06] hover:text-[#F5F7FA]'
                }`}
              >
                <Icon className="h-[16px] w-[16px] shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.id === 'auto-main' && autoMainRule.enabled && (
                  <span
                    className={`ml-auto h-2 w-2 rounded-full ${
                      active ? 'bg-white' : 'bg-[#30D158]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* USB Hub Live Watcher Status Pill */}
        <div className="border-t border-white/[0.07] p-3">
          <div className="rounded-2xl border border-white/[0.07] bg-[#0C0E13]/85 p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[#9BA4B5]">USB Hub Watcher</span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  autoMainRule.enabled
                    ? 'bg-[#30D158]/15 text-[#30D158]'
                    : 'bg-white/[0.07] text-[#8E98AA]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    autoMainRule.enabled ? 'bg-[#30D158]' : 'bg-[#8E98AA]'
                  }`}
                />
                {autoMainRule.enabled ? 'Active' : 'Paused'}
              </span>
            </div>
            <div className="mt-1.5 text-[11px] text-[#8E98AA]">
              Target: <span className="font-medium text-[#F5F7FA]">CiNEXA A22i</span>
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-[#8E98AA]">
              Delay {autoMainRule.settleDelayMs}ms · {autoMainRule.externalPosition}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top macOS Control Bar */}
        <header
          data-tauri-drag-region
          className="flex h-[56px] shrink-0 items-center justify-between gap-4 border-b border-white/[0.07] bg-[#0C0E13]/95 px-6"
        >
          <div className="flex items-center gap-3">
            <select
              aria-label="Active Display"
              value={selectedDisplay?.displayId ?? ''}
              disabled={displays.length === 0}
              onChange={(e) => setSelectedDisplayId(Number(e.target.value))}
              className="h-8 min-w-[230px] rounded-xl border border-white/10 bg-[#161A23] px-3 text-xs font-medium text-[#F5F7FA] outline-none focus:border-[#0A84FF] disabled:text-[#8E98AA]"
            >
              {displays.length === 0 ? (
                <option value="">No Active macOS Display Handle</option>
              ) : (
                displays.map((d) => (
                  <option key={d.displayId} value={d.displayId}>
                    {d.name} {d.isMain ? '★ Main' : ''} ({d.logicalWidth}×{d.logicalHeight})
                  </option>
                ))
              )}
            </select>

            {selectedDisplay && (
              <span className="hidden rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-[#9BA4B5] md:inline-block">
                {Math.round(selectedDisplay.refreshRateHz)} Hz
                {selectedDisplay.isHidpi ? ' · HiDPI' : ''}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void refreshDisplays()}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/10 bg-[#161A23] px-3 text-xs font-medium text-[#F5F7FA] transition-colors hover:bg-[#1E2430] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#0A84FF] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </header>

        <main className="min-w-0 flex-1 overflow-y-auto px-7 py-6">
          <div className="mx-auto max-w-[1060px]">{children}</div>
        </main>
      </div>

      {/* macOS Floating Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-2xl border border-white/15 bg-[#1B202C]/95 px-4 py-3 shadow-2xl backdrop-blur-md">
          <span
            className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
              toast.tone === 'success'
                ? 'bg-[#30D158]'
                : toast.tone === 'error'
                  ? 'bg-[#FF453A]'
                  : toast.tone === 'warning'
                    ? 'bg-[#FF9F0A]'
                    : 'bg-[#0A84FF]'
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#F5F7FA]">{toast.title}</div>
            <div className="mt-0.5 text-xs text-[#9BA4B5]">{toast.message}</div>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            className="rounded-md p-0.5 text-[#8E98AA] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
