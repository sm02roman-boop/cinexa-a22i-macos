import React from 'react';
import {
  CheckCircle2,
  Clock,
  LayoutTemplate,
  Star,
  Usb,
  XCircle,
} from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import { AppleToggle } from '@/components/AppleToggle';
import type { AutoMainMatchMode, ExternalPosition } from '@/types/display';

const POSITIONS: Array<{ id: ExternalPosition; label: string; hint: string }> = [
  { id: 'above', label: 'Above MacBook', hint: 'External sits over laptop screen' },
  { id: 'left', label: 'Left of MacBook', hint: 'External on your left side' },
  { id: 'right', label: 'Right of MacBook', hint: 'External on your right side' },
  { id: 'below', label: 'Below MacBook', hint: 'External under laptop screen' },
];

export const AutoMainPage: React.FC = () => {
  const {
    displays,
    autoMainRule,
    eventLogs,
    saveAutoMainRule,
    promoteMain,
  } = useDisplays();

  const patch = (partial: Partial<typeof autoMainRule>) => {
    void saveAutoMainRule({ ...autoMainRule, ...partial });
  };

  const externalDisplays = displays.filter((d) => !d.isBuiltin);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">
          USB Hub Auto Main Display
        </h1>
        <p className="mt-1 text-xs text-[#8E98AA]">
          Automatically promotes your Walton CiNEXA A22i (WD215I09) to macOS Main Display (Menu Bar + Dock) whenever your USB-C hub connects.
        </p>
      </div>

      {/* Master Automation Rule Card */}
      <section className="mac-card-hero p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#30D158]/15 text-[#30D158]">
              <Usb className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-semibold text-[#F5F7FA]">
                Auto-Promote on USB Hub Connect
              </div>
              <div className="text-xs text-[#9BA4B5]">
                Background CoreGraphics watcher detects external display hot-plug events and sets origin (0, 0) automatically.
              </div>
            </div>
          </div>
          <AppleToggle
            checked={autoMainRule.enabled}
            onChange={(v) => patch({ enabled: v })}
            label="Toggle Auto Main Display"
          />
        </div>
      </section>

      {/* Match Strategy + Settle Delay */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="mac-card p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#F5F7FA]">Display Matching Rule</h2>
            <p className="text-xs text-[#8E98AA]">
              Choose how CiNEXA Studio identifies your external display through a USB-C hub
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#0C0E13] p-1">
            {(
              [
                { id: 'model_keywords', label: 'Model Match' },
                { id: 'any_external', label: 'Any External' },
                { id: 'pinned_display', label: 'Pinned ID' },
              ] as Array<{ id: AutoMainMatchMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => patch({ matchMode: opt.id })}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  autoMainRule.matchMode === opt.id
                    ? 'bg-[#0A84FF] text-white'
                    : 'text-[#8E98AA] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {autoMainRule.matchMode === 'model_keywords' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#9BA4B5]">
                Target Model Keywords (comma-separated)
              </label>
              <input
                type="text"
                value={autoMainRule.modelKeywords}
                onChange={(e) => patch({ modelKeywords: e.target.value })}
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0C0E13] px-3 font-mono text-xs text-[#F5F7FA] outline-none focus:border-[#0A84FF]"
              />
              <p className="mt-1.5 text-[11px] text-[#8E98AA]">
                Tip: If your USB-C hub hides the monitor name as &quot;Generic External Display&quot;, switch to <strong className="text-[#F5F7FA]">Any External</strong>.
              </p>
            </div>
          )}

          {autoMainRule.matchMode === 'pinned_display' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#9BA4B5]">
                Pinned External Display
              </label>
              <select
                value={autoMainRule.pinnedDisplayId ?? ''}
                onChange={(e) =>
                  patch({ pinnedDisplayId: e.target.value ? Number(e.target.value) : null })
                }
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0C0E13] px-3 text-xs text-[#F5F7FA]"
              >
                <option value="">Select connected external display...</option>
                {externalDisplays.map((d) => (
                  <option key={d.displayId} value={d.displayId}>
                    {d.name} (ID {d.displayId})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="border-t border-white/[0.07] pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium text-[#F5F7FA]">
                <Clock className="h-3.5 w-3.5 text-[#0A84FF]" />
                USB-C Hub Settle Delay
              </span>
              <span className="font-mono font-semibold text-[#0A84FF]">
                {autoMainRule.settleDelayMs} ms
              </span>
            </div>
            <input
              type="range"
              min={500}
              max={5000}
              step={100}
              value={autoMainRule.settleDelayMs}
              onChange={(e) => patch({ settleDelayMs: Number(e.target.value) })}
              className="mt-2.5 w-full accent-[#0A84FF]"
            />
            <p className="mt-1 text-[11px] text-[#8E98AA]">
              Waits briefly after USB-C hub attachment so HDMI/DisplayPort link training completes before moving the menu bar.
            </p>
          </div>
        </section>

        {/* Relative Screen Alignment Picker */}
        <section className="mac-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#F5F7FA]">
                Relative Desk Alignment
              </h2>
              <p className="text-xs text-[#8E98AA]">
                Where your CiNEXA A22i sits relative to your MacBook screen
              </p>
            </div>
            <LayoutTemplate className="h-4 w-4 text-[#0A84FF]" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {POSITIONS.map((pos) => {
              const active = autoMainRule.externalPosition === pos.id;
              return (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => patch({ externalPosition: pos.id })}
                  className={`rounded-xl border p-3 text-left transition-all ${
                    active
                      ? 'border-[#0A84FF] bg-[#0A84FF]/15 text-white'
                      : 'border-white/10 bg-[#0C0E13]/80 text-[#9BA4B5] hover:border-white/25 hover:text-white'
                  }`}
                >
                  <div className="text-xs font-semibold">{pos.label}</div>
                  <div className="mt-0.5 text-[11px] opacity-80">{pos.hint}</div>
                </button>
              );
            })}
          </div>

          {externalDisplays.length > 0 && (
            <div className="border-t border-white/[0.07] pt-3">
              <button
                type="button"
                onClick={() =>
                  void promoteMain(externalDisplays[0].displayId, autoMainRule.externalPosition)
                }
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A84FF] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#2a96ff]"
              >
                <Star className="h-3.5 w-3.5 fill-white" />
                <span>Apply Now to {externalDisplays[0].name}</span>
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Live USB Hub Event Timeline */}
      <section className="mac-card p-5">
        <h2 className="text-sm font-semibold text-[#F5F7FA]">Recent USB Hub &amp; Main Display Events</h2>
        <p className="mt-0.5 text-xs text-[#8E98AA]">
          Live log of hot-plug detections and CoreGraphics origin promotions
        </p>

        <div className="mt-4 space-y-2">
          {eventLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-[#0C0E13]/70 py-6 text-center text-xs text-[#8E98AA]">
              No USB hub events logged yet.
            </div>
          ) : (
            eventLogs.slice(0, 8).map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#0C0E13]/80 px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  {ev.success ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#30D158]" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-[#FF9F0A]" />
                  )}
                  <div>
                    <div className="font-medium text-[#F5F7FA]">{ev.summary}</div>
                    {ev.detail && <div className="text-[11px] text-[#8E98AA]">{ev.detail}</div>}
                  </div>
                </div>
                <span className="font-mono text-[10px] text-[#8E98AA]">
                  {new Date(ev.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
