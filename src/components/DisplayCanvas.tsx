import React from 'react';
import { Laptop, Monitor, Star, Usb } from 'lucide-react';
import type { ExternalPosition, MacDisplay } from '@/types/display';

interface DisplayCanvasProps {
  displays: MacDisplay[];
  selectedDisplayId: number | null;
  externalPosition: ExternalPosition;
  onSelect: (id: number) => void;
  onPromoteMain: (id: number) => void;
}

export const DisplayCanvas: React.FC<DisplayCanvasProps> = ({
  displays,
  selectedDisplayId,
  externalPosition,
  onSelect,
  onPromoteMain,
}) => {
  if (displays.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#0E1117]/80 px-6 py-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0A84FF]/15 text-[#0A84FF]">
          <Usb className="h-6 w-6" />
        </div>
        <div className="mt-3 text-sm font-semibold text-[#F5F7FA]">
          Waiting for Native macOS CoreGraphics Displays
        </div>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#8E98AA]">
          Launch <span className="font-medium text-[#F5F7FA]">CiNEXA Studio.app</span> on macOS to see your live MacBook +{' '}
          <span className="text-[#0A84FF]">Walton CiNEXA A22i (WD215I09)</span> arrangement canvas, one-click Main Display promotion, and automatic USB-C Hub detection.
        </p>
        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[11px] text-[#9BA4B5]">
          <span className="h-2 w-2 rounded-full bg-[#30D158]" />
          <span>Configured Alignment: External {externalPosition.toUpperCase()} of Built-in</span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0A0C10]/90 p-5">
      <div className="mb-3 flex items-center justify-between text-xs text-[#8E98AA]">
        <span>Live macOS Display Arrangement — click any screen to inspect or promote to Main</span>
        <span className="font-mono text-[11px] text-[#9BA4B5]">
          {displays.length} active display{displays.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-5 py-4">
        {displays.map((d) => {
          const selected = d.displayId === selectedDisplayId;
          return (
            <div
              key={d.displayId}
              onClick={() => onSelect(d.displayId)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelect(d.displayId);
              }}
              className={`group relative flex w-[250px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-4 transition-all duration-150 ${
                selected
                  ? 'border-[#0A84FF] bg-gradient-to-b from-[#0A84FF]/18 to-[#141822] shadow-[0_0_28px_rgba(10,132,255,0.18)]'
                  : 'border-white/10 bg-[#151923] hover:border-white/25'
              }`}
            >
              {/* macOS Menu Bar indicator stripe when Main Display */}
              <div
                className={`-mx-4 -mt-4 mb-3 flex h-5 items-center justify-between px-3 text-[10px] font-semibold ${
                  d.isMain
                    ? 'bg-[#0A84FF] text-white'
                    : 'bg-white/[0.04] text-[#8E98AA]'
                }`}
              >
                <span className="flex items-center gap-1">
                  {d.isMain ? (
                    <>
                      <Star className="h-2.5 w-2.5 fill-white" />
                      <span>MAIN DISPLAY (MENU BAR)</span>
                    </>
                  ) : (
                    <span>SECONDARY DISPLAY</span>
                  )}
                </span>
                <span className="font-mono">{Math.round(d.refreshRateHz)}Hz</span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#F5F7FA]">{d.name}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#9BA4B5]">
                    {d.logicalWidth} × {d.logicalHeight}
                    {d.isHidpi ? ' · HiDPI' : ''}
                  </div>
                </div>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-[#9BA4B5]">
                  {d.isBuiltin ? <Laptop className="h-4 w-4" /> : <Monitor className="h-4 w-4 text-[#0A84FF]" />}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
                <span className="truncate text-[11px] text-[#8E98AA]">
                  {d.connectionType ?? (d.isBuiltin ? 'Built-in' : 'External')}
                </span>
                {!d.isMain ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPromoteMain(d.displayId);
                    }}
                    className="rounded-lg bg-[#0A84FF] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#2a96ff]"
                  >
                    Make Main
                  </button>
                ) : (
                  <span className="rounded-full bg-[#30D158]/15 px-2 py-0.5 text-[10px] font-semibold text-[#30D158]">
                    Origin (0, 0)
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
