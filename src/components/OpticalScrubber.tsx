import React, { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

interface OpticalScrubberProps {
  label: string;
  caption?: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  accent?: 'amber' | 'mint' | 'chalk';
  icon: React.ReactNode;
  disabled?: boolean;
  onChangeLive?: (val: number) => void;
  onCommit: (val: number) => void;
}

export const OpticalScrubber: React.FC<OpticalScrubberProps> = ({
  label,
  caption,
  value,
  min,
  max,
  unit = '%',
  accent = 'amber',
  icon,
  disabled = false,
  onChangeLive,
  onCommit,
}) => {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const pct = Math.min(100, Math.max(0, ((draft - min) / (max - min)) * 100));
  const fill =
    accent === 'mint'
      ? 'rgba(52, 211, 153, 0.32)'
      : accent === 'chalk'
        ? 'rgba(250, 250, 250, 0.24)'
        : 'rgba(245, 165, 36, 0.34)';
  const textTone =
    accent === 'mint'
      ? 'text-[#34D399]'
      : accent === 'chalk'
        ? 'text-[#FAFAFA]'
        : 'text-[#F5A524]';

  const step = max - min <= 15 ? 1 : 5;

  const nudge = (delta: number) => {
    if (disabled) return;
    const next = Math.min(max, Math.max(min, draft + delta));
    setDraft(next);
    onChangeLive?.(next);
    onCommit(next);
  };

  return (
    <div className="rounded-2xl border border-white/[0.07] bg-[#0E0F13]/90 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-[#16181E]">
            {icon}
          </div>
          <div>
            <div className="text-[13px] font-semibold tracking-tight text-[#FAFAFA]">{label}</div>
            {caption && <div className="text-[11px] text-[#8A8F98]">{caption}</div>}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={disabled || draft <= min}
            onClick={() => nudge(-step)}
            aria-label={`Decrease ${label}`}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-[#16181E] text-[#8A8F98] transition-colors hover:border-white/20 hover:text-white disabled:opacity-35"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span
            className={`min-w-[56px] rounded-lg border border-white/[0.08] bg-[#09090B] px-2.5 py-1 text-center font-mono text-xs font-bold tabular-nums ${textTone}`}
          >
            {draft}
            {unit}
          </span>
          <button
            type="button"
            disabled={disabled || draft >= max}
            onClick={() => nudge(step)}
            aria-label={`Increase ${label}`}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-[#16181E] text-[#8A8F98] transition-colors hover:border-white/20 hover:text-white disabled:opacity-35"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Tactile Ruler Track */}
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          value={draft}
          disabled={disabled}
          onChange={(e) => {
            const v = Number(e.target.value);
            setDraft(v);
            onChangeLive?.(v);
          }}
          onMouseUp={() => onCommit(draft)}
          onKeyUp={() => onCommit(draft)}
          onTouchEnd={() => onCommit(draft)}
          className="optical-fader"
          style={{
            background: `repeating-linear-gradient(to right, transparent 0px, transparent 14px, rgba(255,255,255,0.08) 14px, rgba(255,255,255,0.08) 15px), linear-gradient(to right, ${fill} 0%, ${fill} ${pct}%, #0D0E12 ${pct}%, #0D0E12 100%)`,
          }}
        />
        <div className="mt-1.5 flex justify-between font-mono text-[10px] tabular-nums text-[#8A8F98]">
          <span>{min}{unit}</span>
          <span>{Math.round((min + max) / 2)}{unit}</span>
          <span>{max}{unit}</span>
        </div>
      </div>
    </div>
  );
};
