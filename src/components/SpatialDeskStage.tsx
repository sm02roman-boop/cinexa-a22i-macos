import React from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Star, Usb } from 'lucide-react';
import type { ExternalPosition, MacDisplay } from '@/types/display';

interface SpatialDeskStageProps {
  displays: MacDisplay[];
  selectedDisplayId: number | null;
  externalPosition: ExternalPosition;
  autoMainEnabled: boolean;
  previewBrightness: number;
  previewWarmth: number;
  onSelect: (id: number) => void;
  onPromoteMain: (id: number) => void;
  onChangePosition: (pos: ExternalPosition) => void;
}

export const SpatialDeskStage: React.FC<SpatialDeskStageProps> = ({
  displays,
  selectedDisplayId,
  externalPosition,
  autoMainEnabled,
  previewBrightness,
  previewWarmth,
  onSelect,
  onPromoteMain,
  onChangePosition,
}) => {
  const isLive = displays.length > 0;
  const external = displays.find((d) => !d.isBuiltin) ?? null;
  const builtin = displays.find((d) => d.isBuiltin) ?? null;

  const brightness = external?.brightnessPercent ?? previewBrightness;
  const warmth = external?.warmthPercent ?? previewWarmth;

  // Live optical screen simulation color (responds immediately to Brightness & Eye-Care Warmth!)
  const screenOpacity = Math.max(0.22, brightness / 100);
  const warmTint = `rgba(245, 165, 36, ${(warmth / 100) * 0.42})`;

  const flexDirection =
    externalPosition === 'above'
      ? 'flex-col'
      : externalPosition === 'below'
        ? 'flex-col-reverse'
        : externalPosition === 'left'
          ? 'flex-row'
          : 'flex-row-reverse';

  const extIsMain = external ? external.isMain : autoMainEnabled;

  return (
    <div className="studio-stage-grid relative overflow-hidden rounded-[24px] border border-white/[0.09] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
      {/* Subtle Ambient Optical Glow synced to screen warmth */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[440px] -translate-x-1/2 rounded-full blur-3xl transition-colors duration-300"
        style={{
          background:
            warmth > 20
              ? `rgba(245, 165, 36, ${0.14 + (warmth / 100) * 0.14})`
              : 'rgba(52, 211, 153, 0.10)',
        }}
      />

      {/* Top Stage Telemetry Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
              isLive
                ? 'border-[#34D399]/35 bg-[#34D399]/12 text-[#34D399]'
                : 'border-[#F5A524]/35 bg-[#F5A524]/10 text-[#F5A524]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isLive ? 'bg-[#34D399]' : 'bg-[#F5A524]'
              }`}
            />
            {isLive ? 'CoreGraphics Live Topology' : 'Desk Stage Preview · Awaiting macOS App'}
          </span>
          <span className="hidden font-mono text-[11px] text-[#8A8F98] sm:inline">
            {isLive
              ? `${displays.length} active display${displays.length === 1 ? '' : 's'}`
              : 'Walton CiNEXA A22i (WD215I09) · 21.45" IPS 100Hz'}
          </span>
        </div>

        {/* Instant 4-Way Desk Alignment Switcher */}
        <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#121316]/90 p-1">
          {(
            [
              { id: 'above', icon: ArrowUp, label: 'Above' },
              { id: 'left', icon: ArrowLeft, label: 'Left' },
              { id: 'right', icon: ArrowRight, label: 'Right' },
              { id: 'below', icon: ArrowDown, label: 'Below' },
            ] as Array<{
              id: ExternalPosition;
              icon: React.ComponentType<{ className?: string }>;
              label: string;
            }>
          ).map((dir) => {
            const Icon = dir.icon;
            const active = externalPosition === dir.id;
            return (
              <button
                key={dir.id}
                type="button"
                onClick={() => onChangePosition(dir.id)}
                title={`Place CiNEXA A22i ${dir.label} of MacBook`}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[#F5A524] text-[#09090B] font-semibold'
                    : 'text-[#8A8F98] hover:text-white'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span className="hidden md:inline">{dir.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Physical Spatial Monitor Arrangement */}
      <div
        className={`relative z-10 mt-7 flex min-h-[268px] items-center justify-center gap-5 ${flexDirection}`}
      >
        {/* External Monitor: Walton CiNEXA A22i (WD215I09) */}
        <div
          onClick={() => external && onSelect(external.displayId)}
          className={`group relative flex flex-col items-center transition-all ${
            external ? 'cursor-pointer' : ''
          }`}
        >
          {/* 3-Side Frameless Display Bezel */}
          <div
            className={`relative h-[168px] w-[298px] overflow-hidden rounded-[14px] border-2 transition-all ${
              external && selectedDisplayId === external.displayId
                ? 'border-[#F5A524] shadow-[0_0_32px_rgba(245,165,36,0.22)]'
                : extIsMain
                  ? 'border-[#34D399]/70 shadow-[0_0_28px_rgba(52,211,153,0.16)]'
                  : 'border-white/20'
            } bg-[#09090B]`}
          >
            {/* Dynamic Screen Canvas reflecting Brightness + Eye-Care Warmth */}
            <div
              className="absolute inset-0 transition-all duration-200"
              style={{
                opacity: screenOpacity,
                background:
                  'radial-gradient(circle at 22% 30%, #272B36 0%, #14161D 60%, #0D0E12 100%)',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0 transition-colors duration-200"
              style={{ backgroundColor: warmTint }}
            />

            {/* macOS Menu Bar Strip (moves dynamically to whichever display is Main!) */}
            <div
              className={`relative z-10 flex h-5 items-center justify-between px-2.5 text-[9px] font-semibold transition-colors ${
                extIsMain
                  ? 'bg-[#FAFAFA]/92 text-[#09090B]'
                  : 'bg-black/45 text-white/50'
              }`}
            >
              <span className="flex items-center gap-1">
                {extIsMain && <Star className="h-2.5 w-2.5 fill-[#09090B]" />}
                <span>{extIsMain ? 'MAIN DISPLAY · MENU BAR' : 'SECONDARY'}</span>
              </span>
              <span className="font-mono">
                {external ? `${Math.round(external.refreshRateHz)}Hz` : '100Hz'}
              </span>
            </div>

            {/* Screen Center Hardware Spec */}
            <div className="relative z-10 flex h-[118px] flex-col items-center justify-center px-3 text-center">
              <div className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
                {external?.name ?? 'Walton CiNEXA A22i'}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[#FAFAFA]/75">
                {external
                  ? `${external.logicalWidth} × ${external.logicalHeight}${external.isHidpi ? ' · HiDPI' : ''}${external.isMirroring ? ' · Mirrored' : ''}`
                  : '1920 × 1080 · 21.45" IPS'}
              </div>
              {external?.ddcSupported && (
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1 font-mono text-[9px]">
                  <span className="rounded bg-[#34D399]/15 px-1.5 py-0.5 text-[#34D399]">
                    DDC Live
                  </span>
                  <span className="rounded bg-black/45 px-1.5 py-0.5 text-[#F5A524]">
                    Lum {Math.round(brightness)}%
                  </span>
                  {external.contrastPercent !== null && (
                    <span className="rounded bg-black/45 px-1.5 py-0.5 text-[#FAFAFA]/80">
                      Con {external.contrastPercent}%
                    </span>
                  )}
                  {external.volumePercent !== null && (
                    <span className="rounded bg-black/45 px-1.5 py-0.5 text-[#FAFAFA]/80">
                      Vol {external.volumePercent}%
                    </span>
                  )}
                </div>
              )}
              <div className="mt-2 flex items-center gap-2">
                {external && !external.isMain ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPromoteMain(external.displayId);
                    }}
                    className="rounded-full bg-[#F5A524] px-3 py-1 text-[10px] font-bold text-[#09090B] shadow-md transition-transform hover:scale-105"
                  >
                    ★ Move Menu Bar Here
                  </button>
                ) : (
                  <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 font-mono text-[10px] text-[#34D399]">
                    {extIsMain ? 'Origin (0, 0) · Dock Active' : 'Standby'}
                  </span>
                )}
              </div>
            </div>

            {/* macOS Dock Pill when Main */}
            {extIsMain && (
              <div className="relative z-10 mx-auto mb-1.5 flex h-3 w-24 items-center justify-center gap-1 rounded-full border border-white/20 bg-white/15 px-2 backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-[#F5A524]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                <span className="h-1.5 w-1.5 rounded-full bg-white/80" />
                <span className="h-1.5 w-1.5 rounded-full bg-white/50" />
              </div>
            )}
          </div>
          {/* Minimalist Monitor Stand */}
          <div className="h-3.5 w-8 bg-gradient-to-b from-[#2A2D36] to-[#18191F]" />
          <div className="h-1.5 w-24 rounded-full bg-[#2A2D36]" />
        </div>

        {/* USB-C Hub Bridge Indicator Pill */}
        <div className="flex flex-col items-center gap-1">
          <div
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-semibold ${
              autoMainEnabled
                ? 'border-[#34D399]/35 bg-[#34D399]/10 text-[#34D399]'
                : 'border-white/10 bg-[#15161B] text-[#8A8F98]'
            }`}
          >
            <Usb className="h-3 w-3" />
            <span>USB-C HUB</span>
          </div>
          <span className="font-mono text-[9px] text-[#8A8F98]">
            {autoMainEnabled ? 'AUTO-MAIN ARMED' : 'MANUAL'}
          </span>
        </div>

        {/* MacBook Built-in Display */}
        <div
          onClick={() => builtin && onSelect(builtin.displayId)}
          className={`flex flex-col items-center ${builtin ? 'cursor-pointer' : ''}`}
        >
          <div
            className={`relative h-[106px] w-[176px] overflow-hidden rounded-t-[10px] border-2 transition-all ${
              builtin && selectedDisplayId === builtin.displayId
                ? 'border-[#F5A524]'
                : 'border-white/15'
            } bg-[#111217]`}
          >
            {/* MacBook Notch */}
            <div className="mx-auto h-2 w-8 rounded-b-md bg-black" />
            <div
              className={`flex h-4 items-center justify-center text-[8px] font-semibold ${
                !extIsMain ? 'bg-white/90 text-[#09090B]' : 'text-white/40'
              }`}
            >
              {!extIsMain ? '★ MAIN DISPLAY' : 'EXTENDED'}
            </div>
            <div className="flex h-[68px] flex-col items-center justify-center px-2 text-center">
              <div className="text-[11px] font-semibold text-[#FAFAFA]">
                {builtin?.name ?? 'MacBook Display'}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-[#8A8F98]">
                {builtin
                  ? `${builtin.logicalWidth}×${builtin.logicalHeight}`
                  : 'Built-in Retina'}
              </div>
              {builtin && !builtin.isMain && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPromoteMain(builtin.displayId);
                  }}
                  className="mt-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[9px] font-medium text-[#FAFAFA] hover:border-[#F5A524]"
                >
                  Make Main
                </button>
              )}
            </div>
          </div>
          {/* MacBook Aluminum Deck */}
          <div className="h-2 w-[204px] rounded-b-lg bg-gradient-to-b from-[#3A3D47] to-[#22242B]" />
        </div>
      </div>
    </div>
  );
};
