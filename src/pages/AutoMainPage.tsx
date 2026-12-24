import React from 'react';
import { CheckCircle2, Clock, Moon, Star, Sun, Usb, XCircle } from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';
import { AppleToggle } from '@/components/AppleToggle';
import type { AutoMainMatchMode, ExternalPosition } from '@/types/display';

const POSITIONS: Array<{ id: ExternalPosition; label: string; hint: string }> = [
  { id: 'above', label: 'Above MacBook', hint: 'External sits above laptop' },
  { id: 'left', label: 'Left of MacBook', hint: 'External to the left' },
  { id: 'right', label: 'Right of MacBook', hint: 'External to the right' },
  { id: 'below', label: 'Below MacBook', hint: 'External underneath' },
];

export const AutoMainPage: React.FC = () => {
  const {
    displays,
    profiles,
    autoMainRule,
    schedule,
    eventLogs,
    saveAutoMainRule,
    saveSchedule,
    promoteMain,
  } = useDisplays();

  const patch = (partial: Partial<typeof autoMainRule>) => {
    void saveAutoMainRule({ ...autoMainRule, ...partial });
  };

  const externalDisplays = displays.filter((d) => !d.isBuiltin);

  return (
    <div className="space-y-5">
      <section className="studio-surface flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#34D399]/30 bg-[#34D399]/12 text-[#34D399]">
            <Usb className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#FAFAFA]">
              USB-C Hub Auto Main Display
            </h1>
            <p className="text-xs text-[#8A8F98]">
              Watches CoreGraphics topology and moves macOS Menu Bar + Dock to your Walton CiNEXA A22i automatically on plug-in.
            </p>
          </div>
        </div>
        <AppleToggle
          checked={autoMainRule.enabled}
          onChange={(v) => patch({ enabled: v })}
          label="Enable Auto Main Display"
        />
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="studio-surface space-y-4 p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#FAFAFA]">Display Match Strategy</h2>
            <p className="text-xs text-[#8A8F98]">
              How CiNEXA Studio identifies your external monitor when attached via USB-C hub
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/[0.07] bg-[#0B0C0F] p-1">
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
                    ? 'bg-[#FAFAFA] text-[#09090B]'
                    : 'text-[#8A8F98] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {autoMainRule.matchMode === 'model_keywords' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#8A8F98]">
                Target Model Keywords
              </label>
              <input
                type="text"
                value={autoMainRule.modelKeywords}
                onChange={(e) => patch({ modelKeywords: e.target.value })}
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0C0F] px-3 font-mono text-xs text-[#FAFAFA] outline-none focus:border-[#F5A524]"
              />
              <p className="mt-1.5 text-[11px] text-[#8A8F98]">
                If your USB-C hub masks the monitor name, select <span className="text-[#FAFAFA]">Any External</span>.
              </p>
            </div>
          )}

          {autoMainRule.matchMode === 'pinned_display' && (
            <select
              value={autoMainRule.pinnedDisplayId ?? ''}
              onChange={(e) =>
                patch({ pinnedDisplayId: e.target.value ? Number(e.target.value) : null })
              }
              className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0C0F] px-3 text-xs text-[#FAFAFA]"
            >
              <option value="">Select attached external display...</option>
              {externalDisplays.map((d) => (
                <option key={d.displayId} value={d.displayId}>
                  {d.name} (ID {d.displayId})
                </option>
              ))}
            </select>
          )}

          <div className="border-t border-white/[0.07] pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium text-[#FAFAFA]">
                <Clock className="h-3.5 w-3.5 text-[#F5A524]" />
                USB-C Hub Settle Delay
              </span>
              <span className="font-mono font-bold text-[#F5A524]">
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
              className="mt-2.5 w-full accent-[#F5A524]"
            />
          </div>

          <div className="space-y-3 border-t border-white/[0.07] pt-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#FAFAFA]">
                  Auto Un-Mirror on Hub Connect
                </div>
                <div className="text-[11px] text-[#8A8F98]">
                  Automatically switches WD215I09 from Mirrored to Extended Desktop
                </div>
              </div>
              <AppleToggle
                checked={autoMainRule.autoUnmirrorOnConnect}
                onChange={(v) => patch({ autoUnmirrorOnConnect: v })}
                label="Auto Un-Mirror on Hub Connect"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#FAFAFA]">Configuration Protection</div>
                <div className="text-[11px] text-[#8A8F98]">
                  Protects your Main Display &amp; alignment rule across USB hub reconnects
                </div>
              </div>
              <AppleToggle
                checked={autoMainRule.configurationProtection}
                onChange={(v) => patch({ configurationProtection: v })}
                label="Configuration Protection"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#8A8F98]">
                Auto-Apply Profile on USB-C Hub Connect
              </label>
              <select
                value={autoMainRule.applyProfileOnConnect ?? ''}
                onChange={(e) =>
                  patch({ applyProfileOnConnect: e.target.value ? e.target.value : null })
                }
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0C0F] px-3 text-xs text-[#FAFAFA]"
              >
                <option value="">None (Promote Main Display only)</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.badge})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section className="studio-surface space-y-4 p-5">
          <div>
            <h2 className="text-sm font-semibold text-[#FAFAFA]">Desk Geometry Alignment</h2>
            <p className="text-xs text-[#8A8F98]">
              Origin (0, 0) moves to CiNEXA A22i; MacBook aligns cleanly without overlap
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {POSITIONS.map((pos) => {
              const active = autoMainRule.externalPosition === pos.id;
              return (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => patch({ externalPosition: pos.id })}
                  className={`rounded-xl border p-3.5 text-left transition-all ${
                    active
                      ? 'border-[#F5A524] bg-[#F5A524]/12 text-[#FAFAFA]'
                      : 'border-white/[0.08] bg-[#0B0C0F] text-[#8A8F98] hover:border-white/20 hover:text-white'
                  }`}
                >
                  <div className="text-xs font-semibold">{pos.label}</div>
                  <div className="mt-0.5 text-[11px] opacity-75">{pos.hint}</div>
                </button>
              );
            })}
          </div>

          {externalDisplays.length > 0 && (
            <button
              type="button"
              onClick={() =>
                void promoteMain(externalDisplays[0].displayId, autoMainRule.externalPosition)
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5A524] py-2.5 text-xs font-bold text-[#09090B] hover:bg-[#f7b548]"
            >
              <Star className="h-3.5 w-3.5 fill-[#09090B]" />
              <span>Promote {externalDisplays[0].name} Now</span>
            </button>
          )}
        </section>
      </div>

      {/* Day / Night Circadian Auto-Schedule */}
      <section className="studio-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#F5A524]/30 bg-[#F5A524]/12 text-[#F5A524]">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#FAFAFA]">
                Day / Night Circadian Auto-Schedule
              </h2>
              <p className="text-xs text-[#8A8F98]">
                Automatically switches your WD215I09 between daytime and night Eye-Care profiles by clock hour
              </p>
            </div>
          </div>
          <AppleToggle
            checked={schedule.enabled}
            onChange={(v) => void saveSchedule({ ...schedule, enabled: v })}
            label="Enable Day/Night Auto-Schedule"
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-white/[0.07] bg-[#0B0C0F] p-3.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[#F5A524]">
              <Sun className="h-3.5 w-3.5" />
              <span>Daytime Switch</span>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <select
                value={schedule.dayHour}
                onChange={(e) => void saveSchedule({ ...schedule, dayHour: Number(e.target.value) })}
                className="h-9 rounded-xl border border-white/10 bg-[#141519] px-2.5 font-mono text-xs text-[#FAFAFA]"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
              <select
                value={schedule.dayProfileId}
                onChange={(e) => void saveSchedule({ ...schedule, dayProfileId: e.target.value })}
                className="col-span-2 h-9 rounded-xl border border-white/10 bg-[#141519] px-2.5 text-xs text-[#FAFAFA]"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#0B0C0F] p-3.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[#34D399]">
              <Moon className="h-3.5 w-3.5" />
              <span>Nighttime Eye-Care Switch</span>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <select
                value={schedule.nightHour}
                onChange={(e) =>
                  void saveSchedule({ ...schedule, nightHour: Number(e.target.value) })
                }
                className="h-9 rounded-xl border border-white/10 bg-[#141519] px-2.5 font-mono text-xs text-[#FAFAFA]"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
              <select
                value={schedule.nightProfileId}
                onChange={(e) => void saveSchedule({ ...schedule, nightProfileId: e.target.value })}
                className="col-span-2 h-9 rounded-xl border border-white/10 bg-[#141519] px-2.5 text-xs text-[#FAFAFA]"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      <section className="studio-surface p-5">
        <h2 className="text-sm font-semibold text-[#FAFAFA]">Hot-Plug Event Timeline</h2>
        <div className="mt-3 space-y-2">
          {eventLogs.slice(0, 8).map((ev) => (
            <div
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#0B0C0F] px-3.5 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2.5">
                {ev.success ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-[#F5A524]" />
                )}
                <div>
                  <div className="font-medium text-[#FAFAFA]">{ev.summary}</div>
                  {ev.detail && <div className="text-[11px] text-[#8A8F98]">{ev.detail}</div>}
                </div>
              </div>
              <span className="font-mono text-[10px] text-[#8A8F98]">
                {new Date(ev.timestamp).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
