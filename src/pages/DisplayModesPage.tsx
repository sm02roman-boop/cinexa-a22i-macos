import React, { useMemo, useState } from 'react';
import { CheckCircle2, Copy, MonitorCog, RotateCw, Sparkles, Star } from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';

export const DisplayModesPage: React.FC = () => {
  const { displays, selectedDisplay, changeMode, toggleMirroring, promoteMain } = useDisplays();
  const [hidpiOnly, setHidpiOnly] = useState(false);
  const [highHzOnly, setHighHzOnly] = useState(false);

  const modes = useMemo(() => {
    const list = selectedDisplay?.availableModes ?? [];
    return list.filter((m) => {
      if (hidpiOnly && !m.isHidpi) return false;
      if (highHzOnly && m.refreshRateHz < 75) return false;
      return true;
    });
  }, [selectedDisplay, hidpiOnly, highHzOnly]);

  const builtin = displays.find((d) => d.isBuiltin) ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#FAFAFA]">
            Modes · Mirror · Refresh Rate · HiDPI
          </h1>
          <p className="mt-1 text-xs text-[#8A8F98]">
            CoreGraphics resolution &amp; 100Hz switcher, Mirror vs Extended Desktop toggle, Main Display promotion, and screen orientation readout.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setHidpiOnly((v) => !v)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              hidpiOnly
                ? 'border-[#F5A524] bg-[#F5A524]/15 text-[#F5A524]'
                : 'border-white/10 bg-[#141519] text-[#8A8F98]'
            }`}
          >
            HiDPI Only
          </button>
          <button
            type="button"
            onClick={() => setHighHzOnly((v) => !v)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              highHzOnly
                ? 'border-[#34D399] bg-[#34D399]/15 text-[#34D399]'
                : 'border-white/10 bg-[#141519] text-[#8A8F98]'
            }`}
          >
            75Hz – 100Hz+
          </button>
        </div>
      </div>

      {/* Mirror Display, Main Display & Rotation Control Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <section className="studio-surface flex flex-col justify-between p-4">
          <div className="flex items-center gap-2.5">
            <Copy className="h-4 w-4 text-[#F5A524]" />
            <div>
              <div className="text-xs font-semibold text-[#FAFAFA]">Mirror Display</div>
              <div className="text-[11px] text-[#8A8F98]">
                {selectedDisplay?.isMirroring
                  ? 'Currently Mirrored'
                  : 'Currently Extended Desktop'}
              </div>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={!selectedDisplay || !builtin || selectedDisplay.isBuiltin}
              onClick={() => {
                if (selectedDisplay && builtin) {
                  void toggleMirroring(selectedDisplay.displayId, builtin.displayId);
                }
              }}
              className="flex-1 rounded-xl border border-white/10 bg-[#0D0E12] py-1.5 text-xs font-medium text-[#FAFAFA] hover:border-[#F5A524] disabled:opacity-40"
            >
              Mirror
            </button>
            <button
              type="button"
              disabled={!selectedDisplay}
              onClick={() => {
                if (selectedDisplay) {
                  void toggleMirroring(selectedDisplay.displayId, null);
                }
              }}
              className="flex-1 rounded-xl bg-[#34D399]/15 py-1.5 text-xs font-semibold text-[#34D399] hover:bg-[#34D399]/25 disabled:opacity-40"
            >
              Extend
            </button>
          </div>
        </section>

        <section className="studio-surface flex flex-col justify-between p-4">
          <div className="flex items-center gap-2.5">
            <Star className="h-4 w-4 text-[#34D399]" />
            <div>
              <div className="text-xs font-semibold text-[#FAFAFA]">Main Display Role</div>
              <div className="text-[11px] text-[#8A8F98]">
                {selectedDisplay?.isMain ? 'Active Main Display (Menu Bar)' : 'Secondary Display'}
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={!selectedDisplay || selectedDisplay.isMain}
            onClick={() => selectedDisplay && void promoteMain(selectedDisplay.displayId)}
            className="mt-3 w-full rounded-xl bg-[#F5A524] py-1.5 text-xs font-bold text-[#09090B] hover:bg-[#f7b548] disabled:opacity-40"
          >
            {selectedDisplay?.isMain ? 'Already Main Display' : 'Set as Main Display'}
          </button>
        </section>

        <section className="studio-surface flex flex-col justify-between p-4">
          <div className="flex items-center gap-2.5">
            <RotateCw className="h-4 w-4 text-[#FAFAFA]" />
            <div>
              <div className="text-xs font-semibold text-[#FAFAFA]">Screen Orientation</div>
              <div className="text-[11px] text-[#8A8F98]">CoreGraphics rotation angle</div>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl bg-[#0D0E12] px-3 py-1.5 font-mono text-xs text-[#FAFAFA]">
            <span>Active Angle</span>
            <span className="font-bold text-[#F5A524]">
              {selectedDisplay?.rotationDegrees ?? 0}°
            </span>
          </div>
        </section>
      </div>

      {/* Resolution & Refresh Rate Matrix */}
      <section className="studio-surface p-5">
        {!selectedDisplay ? (
          <div className="flex flex-col items-center py-10 text-center">
            <MonitorCog className="h-8 w-8 text-[#8A8F98]/50" />
            <div className="mt-3 text-sm font-semibold text-[#FAFAFA]">
              No Active macOS Display Connected
            </div>
            <p className="mt-1 max-w-md text-xs text-[#8A8F98]">
              Switchable CoreGraphics display modes (including 1920×1080 @ 100Hz and HiDPI scaled modes) load automatically when running CiNEXA Studio on macOS.
            </p>
          </div>
        ) : modes.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#8A8F98]">
            No modes match the current filters for {selectedDisplay.name}.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {modes.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  void changeMode(
                    selectedDisplay.displayId,
                    m.width,
                    m.height,
                    m.refreshRateHz,
                    m.isHidpi,
                  )
                }
                className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-all ${
                  m.isCurrent
                    ? 'border-[#F5A524] bg-[#F5A524]/15 text-[#FAFAFA]'
                    : 'border-white/10 bg-[#0D0E12] text-[#FAFAFA] hover:border-white/25'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 font-mono text-sm font-semibold tabular-nums">
                    <span>
                      {m.width} × {m.height}
                    </span>
                    {m.isHidpi && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-[#34D399]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#34D399]">
                        <Sparkles className="h-2.5 w-2.5" />
                        HiDPI
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-[#8A8F98]">
                    {m.refreshRateHz} Hz · {m.pixelWidth}×{m.pixelHeight} px
                  </div>
                </div>
                {m.isCurrent && <CheckCircle2 className="h-4 w-4 text-[#F5A524]" />}
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
