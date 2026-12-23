import React, { useMemo, useState } from 'react';
import { CheckCircle2, MonitorCog, Sparkles } from 'lucide-react';
import { useDisplays } from '@/context/DisplayContext';

export const DisplayModesPage: React.FC = () => {
  const { selectedDisplay, changeMode } = useDisplays();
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F5F7FA]">
            Resolution &amp; HiDPI
          </h1>
          <p className="mt-1 text-xs text-[#8E98AA]">
            Native CoreGraphics resolution, Retina HiDPI scaling, and refresh rate switcher (60Hz / 75Hz / 100Hz for CiNEXA A22i).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setHidpiOnly((v) => !v)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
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
            className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
              highHzOnly
                ? 'border-[#34D399] bg-[#34D399]/15 text-[#34D399]'
                : 'border-white/10 bg-[#141519] text-[#8A8F98]'
            }`}
          >
            75Hz – 100Hz+
          </button>
        </div>
      </div>

      <section className="studio-surface p-5">
        {!selectedDisplay ? (
          <div className="flex flex-col items-center py-10 text-center">
            <MonitorCog className="h-8 w-8 text-[#8E98AA]/50" />
            <div className="mt-3 text-sm font-semibold text-[#F5F7FA]">
              No Active macOS Display Connected
            </div>
            <p className="mt-1 max-w-md text-xs text-[#8E98AA]">
              Switchable CoreGraphics display modes (including 1920×1080 @ 100Hz and HiDPI scaled modes) load automatically when running CiNEXA Studio on macOS.
            </p>
          </div>
        ) : modes.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#8E98AA]">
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
                    ? 'border-[#0A84FF] bg-[#0A84FF]/15 text-white'
                    : 'border-white/10 bg-[#0C0E13]/80 text-[#F5F7FA] hover:border-white/25'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 font-mono text-sm font-semibold tabular-nums">
                    <span>
                      {m.width} × {m.height}
                    </span>
                    {m.isHidpi && (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-[#BF5AF2]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#BF5AF2]">
                        <Sparkles className="h-2.5 w-2.5" />
                        HiDPI
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-[#8E98AA]">
                    {m.refreshRateHz} Hz · {m.pixelWidth}×{m.pixelHeight} px
                  </div>
                </div>
                {m.isCurrent && <CheckCircle2 className="h-4 w-4 text-[#0A84FF]" />}
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
